use tauri::{
  menu::{Menu, MenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
  Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

/// Show the main window and bring it to the front.
fn show_main(app: &tauri::AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
  }
}

// ---------------------------------------------------------------------------
// AI mode commands (names/args are a fixed contract with the TS bridge).
// ---------------------------------------------------------------------------

const KEYCHAIN_SERVICE: &str = "marginalia";
const KEYCHAIN_USER: &str = "anthropic-api-key";
const MAX_FETCH_BYTES: usize = 2 * 1024 * 1024;

/// Single place that maps the UI's model choice to an API model id.
fn api_model_id(model: &str) -> &'static str {
  match model {
    "haiku" => "claude-haiku-5-5",
    _ => "claude-sonnet-5-5",
  }
}

/// How long a single AI call (CLI subprocess or API request) may run before we
/// give up, so a stuck `claude` child or a stalled socket can't freeze Explore.
const AI_CALL_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(120);

fn keychain_entry() -> Result<keyring::Entry, String> {
  keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_USER).map_err(|e| e.to_string())
}

/// Common full-path install locations for the `claude` CLI, `~` expanded from
/// `$HOME`. GUI-launched apps get a minimal `PATH` that usually lacks `claude`
/// (design §8), so a bare `Command::new("claude")` often fails; these are the
/// fallbacks we probe when it does.
#[cfg(unix)]
fn claude_candidates() -> Vec<String> {
  let home = std::env::var("HOME").unwrap_or_default();
  let expand = |p: &str| -> String {
    match p.strip_prefix("~/") {
      Some(rest) if !home.is_empty() => format!("{home}/{rest}"),
      _ => p.to_string(),
    }
  };
  [
    "~/.local/bin/claude",
    "/usr/local/bin/claude",
    "/opt/homebrew/bin/claude",
    "~/.npm-global/bin/claude",
    "/usr/bin/claude",
  ]
  .iter()
  .map(|p| expand(p))
  .collect()
}

/// Windows install locations for the `claude` shim (a `.cmd`), built from
/// `%APPDATA%` / `%LOCALAPPDATA%`. Pure so it can be unit-tested anywhere.
#[cfg(any(windows, test))]
fn windows_claude_candidates(appdata: Option<&str>, localappdata: Option<&str>) -> Vec<String> {
  let mut v = Vec::new();
  let nonempty = |o: Option<&str>| o.filter(|s| !s.is_empty()).map(|s| s.trim_end_matches('\\').to_string());
  if let Some(a) = nonempty(appdata) {
    v.push(format!("{a}\\npm\\claude.cmd"));
  }
  if let Some(l) = nonempty(localappdata) {
    v.push(format!("{l}\\pnpm\\claude.cmd"));
    v.push(format!("{l}\\npm\\claude.cmd"));
    v.push(format!("{l}\\Programs\\claude\\claude.exe"));
  }
  v
}

/// True if `bin --version` runs and exits successfully. `bin` is a single argv
/// element, never passed through a shell on Unix.
#[cfg(unix)]
fn claude_works(bin: &str) -> bool {
  std::process::Command::new(bin)
    .arg("--version")
    .stdout(std::process::Stdio::null())
    .stderr(std::process::Stdio::null())
    .status()
    .map(|s| s.success())
    .unwrap_or(false)
}

/// Windows: `claude` ships as `claude.cmd`, which a bare spawn may not run, so
/// fall back to `cmd /C <bin> --version` (still one argv element for `bin`).
#[cfg(windows)]
fn claude_works(bin: &str) -> bool {
  use std::process::{Command, Stdio};
  let run = |mut c: Command| {
    c.arg("--version")
      .stdout(Stdio::null())
      .stderr(Stdio::null())
      .status()
      .map(|s| s.success())
      .unwrap_or(false)
  };
  if run(Command::new(bin)) {
    return true;
  }
  let mut c = Command::new("cmd");
  c.args(["/C", bin]);
  run(c)
}

#[cfg(unix)]
fn resolve_platform() -> Option<String> {
  if claude_works("claude") {
    return Some("claude".to_string());
  }
  // A login shell loads the user's profile, so its PATH usually finds `claude`
  // even when the GUI app's inherited PATH does not.
  if let Ok(out) = std::process::Command::new("sh")
    .arg("-lc")
    .arg("command -v claude")
    .output()
  {
    if out.status.success() {
      let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
      if !path.is_empty() && claude_works(&path) {
        return Some(path);
      }
    }
  }
  claude_candidates().into_iter().find(|c| claude_works(c))
}

#[cfg(windows)]
fn resolve_platform() -> Option<String> {
  for name in ["claude", "claude.cmd"] {
    if claude_works(name) {
      return Some(name.to_string());
    }
  }
  if let Ok(out) = std::process::Command::new("where").arg("claude").output() {
    if out.status.success() {
      let text = String::from_utf8_lossy(&out.stdout);
      if let Some(first) = text.lines().map(str::trim).find(|l| !l.is_empty()) {
        if claude_works(first) {
          return Some(first.to_string());
        }
      }
    }
  }
  let appdata = std::env::var("APPDATA").ok();
  let local = std::env::var("LOCALAPPDATA").ok();
  windows_claude_candidates(appdata.as_deref(), local.as_deref())
    .into_iter()
    .find(|c| claude_works(c))
}

/// Resolve a working `claude` executable path: a user-provided `explicit` path
/// first (if it runs), otherwise platform resolution. An invalid explicit path
/// falls through rather than short-circuiting.
fn resolve_claude(explicit: Option<&str>) -> Option<String> {
  if let Some(p) = explicit.map(str::trim).filter(|p| !p.is_empty()) {
    if claude_works(p) {
      return Some(p.to_string());
    }
  }
  resolve_platform()
}

#[tauri::command]
fn ai_detect(cli_path: Option<String>) -> bool {
  resolve_claude(cli_path.as_deref()).is_some()
}

#[tauri::command]
async fn ai_ask_cli(prompt: String, model: String, cli_path: Option<String>) -> Result<String, String> {
  use tokio::io::AsyncReadExt;
  let bin = resolve_claude(cli_path.as_deref()).ok_or_else(|| "claude CLI not found".to_string())?;
  let mut child = tokio::process::Command::new(&bin)
    .arg("-p")
    .arg(&prompt)
    .args(["--output-format", "json", "--allowedTools", "WebSearch", "WebFetch", "--model"])
    .arg(&model)
    .stdin(std::process::Stdio::null())
    .stdout(std::process::Stdio::piped())
    .stderr(std::process::Stdio::piped())
    .spawn()
    .map_err(|e| format!("failed to run claude: {e}"))?;
  let mut stdout = child.stdout.take().expect("piped stdout");
  let mut stderr = child.stderr.take().expect("piped stderr");
  let mut out_buf = Vec::new();
  let mut err_buf = Vec::new();
  // Read both pipes concurrently with the wait so a large output can't fill the
  // pipe buffer and deadlock the child.
  let collect = async {
    let (status, _, _) = tokio::join!(
      child.wait(),
      stdout.read_to_end(&mut out_buf),
      stderr.read_to_end(&mut err_buf),
    );
    status
  };
  // Binding to `let` drops the timeout future (and its borrow of `child`) at the
  // statement's end, so the timeout arm below can still kill the child.
  let finished = tokio::time::timeout(AI_CALL_TIMEOUT, collect).await;
  match finished {
    Ok(status) => {
      let status = status.map_err(|e| format!("failed to run claude: {e}"))?;
      if !status.success() {
        let err = String::from_utf8_lossy(&err_buf);
        return Err(format!("claude exited with {status}: {}", err.trim()));
      }
      Ok(String::from_utf8_lossy(&out_buf).into_owned())
    }
    Err(_) => {
      let _ = child.start_kill();
      Err("claude timed out".to_string())
    }
  }
}

#[tauri::command]
async fn ai_ask_api(prompt: String, model: String) -> Result<String, String> {
  let key = keychain_entry()?
    .get_password()
    .map_err(|_| "no API key stored".to_string())?;
  let body = serde_json::json!({
    "model": api_model_id(&model),
    "max_tokens": 2048,
    "messages": [{ "role": "user", "content": prompt }],
    "tools": [{ "type": "web_search_20250305", "name": "web_search" }],
  });
  let client = reqwest::Client::builder()
    .timeout(AI_CALL_TIMEOUT)
    .build()
    .map_err(|e| e.to_string())?;
  let resp = client
    .post("https://api.anthropic.com/v1/messages")
    .header("x-api-key", key)
    .header("anthropic-version", "2023-06-01")
    .header("content-type", "application/json")
    .body(body.to_string())
    .send()
    .await
    .map_err(|e| e.to_string())?;
  let status = resp.status();
  let text = resp.text().await.map_err(|e| e.to_string())?;
  if !status.is_success() {
    return Err(format!("Anthropic API error {status}: {text}"));
  }
  Ok(text)
}

/// Fetch `url` (https only; redirects capped at 5 and https-only; 15s timeout;
/// body capped at MAX_FETCH_BYTES) and return the raw bytes.
async fn fetch_https_bytes(url: &str) -> Result<Vec<u8>, String> {
  if !url.starts_with("https://") {
    return Err("only https URLs are allowed".into());
  }
  // Follow at most 5 redirects, and only to https targets — a reputable https
  // page that 301s to http:// (or any non-https scheme) is stopped, not
  // downgraded, so the grounded text can't come from a plaintext hop (M2).
  let redirect = reqwest::redirect::Policy::custom(|attempt| {
    if attempt.previous().len() >= 5 {
      attempt.error("too many redirects")
    } else if attempt.url().scheme() != "https" {
      attempt.stop()
    } else {
      attempt.follow()
    }
  });
  let client = reqwest::Client::builder()
    .timeout(std::time::Duration::from_secs(15))
    .redirect(redirect)
    .user_agent("Marginalia/0.1 (fact verification)")
    .build()
    .map_err(|e| e.to_string())?;
  let mut resp = client.get(url).send().await.map_err(|e| e.to_string())?;
  if !resp.status().is_success() {
    return Err(format!("HTTP {}", resp.status()));
  }
  let mut buf: Vec<u8> = Vec::new();
  while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
    buf.extend_from_slice(&chunk);
    if buf.len() > MAX_FETCH_BYTES {
      buf.truncate(MAX_FETCH_BYTES);
      break;
    }
  }
  Ok(buf)
}

/// Decode a fetched body verbatim (no tag stripping).
pub fn raw_body(buf: &[u8]) -> String {
  String::from_utf8_lossy(buf).into_owned()
}

#[tauri::command]
async fn fetch_url_text(url: String) -> Result<String, String> {
  let buf = fetch_https_bytes(&url).await?;
  Ok(html_to_text(&String::from_utf8_lossy(&buf)))
}

/// Like `fetch_url_text` but returns the body unmodified — for XML/JSON APIs
/// (e.g. arXiv Atom) that send no CORS headers and must not be tag-stripped.
#[tauri::command]
async fn fetch_url_raw(url: String) -> Result<String, String> {
  Ok(raw_body(&fetch_https_bytes(&url).await?))
}

#[tauri::command]
fn keychain_set(key: String) -> Result<(), String> {
  keychain_entry()?.set_password(&key).map_err(|e| e.to_string())
}

#[tauri::command]
fn keychain_has() -> bool {
  keychain_entry().and_then(|e| e.get_password().map_err(|e| e.to_string())).is_ok()
}

#[tauri::command]
fn keychain_clear() -> Result<(), String> {
  match keychain_entry()?.delete_credential() {
    Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
    Err(e) => Err(e.to_string()),
  }
}

/// Decode the common named entities plus numeric (decimal/hex) ones.
fn decode_entities(s: &str) -> String {
  let mut out = String::with_capacity(s.len());
  let mut rest = s;
  while let Some(i) = rest.find('&') {
    out.push_str(&rest[..i]);
    rest = &rest[i..];
    let decoded = rest.find(';').filter(|&j| j <= 10).and_then(|j| {
      let name = &rest[1..j];
      let ch = match name {
        "amp" => Some('&'),
        "lt" => Some('<'),
        "gt" => Some('>'),
        "quot" => Some('"'),
        "apos" => Some('\''),
        "nbsp" => Some(' '),
        _ => {
          let num = name.strip_prefix('#')?;
          let code = match num.strip_prefix(['x', 'X']) {
            Some(h) => u32::from_str_radix(h, 16).ok()?,
            None => num.parse::<u32>().ok()?,
          };
          char::from_u32(code)
        }
      };
      ch.map(|c| (c, j + 1))
    });
    match decoded {
      Some((c, len)) => {
        out.push(c);
        rest = &rest[len..];
      }
      None => {
        out.push('&');
        rest = &rest[1..];
      }
    }
  }
  out.push_str(rest);
  out
}

/// Strip tags (and script/style bodies), decode entities, NFC-normalize and
/// collapse whitespace.
pub fn html_to_text(html: &str) -> String {
  use unicode_normalization::UnicodeNormalization;
  let mut text = String::with_capacity(html.len());
  let mut chars = html.char_indices().peekable();
  let lower = html.to_ascii_lowercase();
  while let Some((i, c)) = chars.next() {
    if c != '<' {
      text.push(c);
      continue;
    }
    // Skip script/style content entirely.
    let mut skipped = false;
    for tag in ["script", "style"] {
      if lower[i + 1..].starts_with(tag) {
        let close = format!("</{tag}");
        let end = lower[i..].find(&close).map(|p| i + p).unwrap_or(html.len());
        let end = html[end..].find('>').map(|p| end + p + 1).unwrap_or(html.len());
        while chars.peek().map(|&(j, _)| j < end).unwrap_or(false) {
          chars.next();
        }
        skipped = true;
        break;
      }
    }
    if skipped {
      text.push(' ');
      continue;
    }
    // Ordinary tag: drop through '>' and leave a space so words don't fuse.
    for (_, d) in chars.by_ref() {
      if d == '>' {
        break;
      }
    }
    text.push(' ');
  }
  let decoded = decode_entities(&text);
  decoded
    .nfc()
    .collect::<String>()
    .split_whitespace()
    .collect::<Vec<_>>()
    .join(" ")
}

#[cfg(test)]
mod tests {
  use super::{claude_works, html_to_text, raw_body, resolve_claude, windows_claude_candidates};
  #[cfg(unix)]
  use super::claude_candidates;

  #[test]
  fn raw_body_keeps_markup_verbatim() {
    let xml = "<feed><entry><title>A &amp; B</title></entry></feed>";
    assert_eq!(raw_body(xml.as_bytes()), xml);
  }

  #[cfg(unix)]
  #[test]
  fn claude_candidates_cover_common_locations() {
    let c = claude_candidates();
    assert!(c.iter().any(|p| p.ends_with("/.local/bin/claude")));
    assert!(c.iter().any(|p| p.ends_with("/.npm-global/bin/claude")));
    assert!(c.contains(&"/usr/local/bin/claude".to_string()));
    assert!(c.contains(&"/opt/homebrew/bin/claude".to_string()));
    assert!(c.contains(&"/usr/bin/claude".to_string()));
    // When HOME is set, `~` must be expanded — no candidate keeps a literal `~`.
    if std::env::var("HOME").map(|h| !h.is_empty()).unwrap_or(false) {
      assert!(c.iter().all(|p| !p.starts_with('~')));
    }
  }

  #[test]
  fn bogus_explicit_path_does_not_short_circuit() {
    let bogus = "/definitely/not/here/claude";
    assert!(!claude_works(bogus));
    // Falls back to normal resolution: never returns the bogus path, never panics.
    assert_ne!(resolve_claude(Some(bogus)).as_deref(), Some(bogus));
    // Same result shape as no explicit path at all.
    assert_eq!(resolve_claude(Some(bogus)), resolve_claude(None));
  }

  #[test]
  fn windows_candidates_use_appdata_dirs() {
    let c = windows_claude_candidates(Some("C:\\Users\\u\\AppData\\Roaming"), Some("C:\\Users\\u\\AppData\\Local"));
    assert!(!c.is_empty());
    assert!(c.iter().any(|p| p.starts_with("C:\\Users\\u\\AppData\\Roaming") && p.ends_with("npm\\claude.cmd")));
    assert!(c.iter().any(|p| p.starts_with("C:\\Users\\u\\AppData\\Local") && p.contains("pnpm")));
    assert!(windows_claude_candidates(None, None).is_empty());
  }

  #[test]
  fn strips_tags() {
    assert_eq!(html_to_text("<p>Hello <b>world</b></p>"), "Hello world");
  }

  #[test]
  fn drops_script_and_style() {
    assert_eq!(html_to_text("<style>a{}</style>Hi<script>x<1</script>!"), "Hi !");
  }

  #[test]
  fn decodes_entities() {
    assert_eq!(html_to_text("Tom &amp; Jerry&#39;s&nbsp;show &lt;3 &#x41;"), "Tom & Jerry's show <3 A");
    assert_eq!(html_to_text("a &unknown; b & c"), "a &unknown; b & c");
  }

  #[test]
  fn collapses_whitespace() {
    assert_eq!(html_to_text("a \n\t  b\n\n c"), "a b c");
  }

  #[test]
  fn nfc_normalizes() {
    // "e" + combining acute -> precomposed U+00E9
    assert_eq!(html_to_text("cafe\u{0301}"), "caf\u{00e9}");
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_autostart::init(
      MacosLauncher::LaunchAgent,
      None,
    ))
    // Closing the window parks Marginalia in the tray rather than quitting, so
    // it's there when you want it again. Quit is an explicit tray choice.
    .invoke_handler(tauri::generate_handler![
      ai_detect,
      ai_ask_cli,
      ai_ask_api,
      fetch_url_text,
      fetch_url_raw,
      keychain_set,
      keychain_has,
      keychain_clear
    ])
    .on_window_event(|window, event| {
      if let WindowEvent::CloseRequested { api, .. } = event {
        api.prevent_close();
        let _ = window.hide();
      }
    })
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // A top-bar / menu-bar tray icon: left-click toggles the widget, and a
      // small menu offers Open and Quit.
      let open_item = MenuItem::with_id(app, "open", "Open Marginalia", true, None::<&str>)?;
      let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
      let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

      TrayIconBuilder::with_id("main-tray")
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("Marginalia")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
          "open" => show_main(app),
          "quit" => app.exit(0),
          _ => {}
        })
        .on_tray_icon_event(|tray, event| {
          if let TrayIconEvent::Click {
            button: MouseButton::Left,
            button_state: MouseButtonState::Up,
            ..
          } = event
          {
            let app = tray.app_handle();
            if let Some(window) = app.get_webview_window("main") {
              if window.is_visible().unwrap_or(false) {
                let _ = window.hide();
              } else {
                show_main(app);
              }
            }
          }
        })
        .build(app)?;

      // Greet the user each morning: launch Marginalia at login. Enabled by
      // default so the "opens when I open the laptop" promise holds out of the
      // box; the user can turn it off from the OS login-items list.
      let autostart = app.autolaunch();
      if let Ok(false) = autostart.is_enabled() {
        let _ = autostart.enable();
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
