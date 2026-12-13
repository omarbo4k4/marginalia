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

fn keychain_entry() -> Result<keyring::Entry, String> {
  keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_USER).map_err(|e| e.to_string())
}

#[tauri::command]
fn ai_detect() -> bool {
  std::process::Command::new("claude")
    .arg("--version")
    .stdout(std::process::Stdio::null())
    .stderr(std::process::Stdio::null())
    .status()
    .map(|s| s.success())
    .unwrap_or(false)
}

#[tauri::command]
async fn ai_ask_cli(prompt: String, model: String) -> Result<String, String> {
  tauri::async_runtime::spawn_blocking(move || {
    let out = std::process::Command::new("claude")
      .arg("-p")
      .arg(&prompt)
      .args(["--output-format", "json", "--allowedTools", "WebSearch", "WebFetch", "--model"])
      .arg(&model)
      .output()
      .map_err(|e| format!("failed to run claude: {e}"))?;
    if !out.status.success() {
      let err = String::from_utf8_lossy(&out.stderr);
      return Err(format!("claude exited with {}: {}", out.status, err.trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
  })
  .await
  .map_err(|e| e.to_string())?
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
  let resp = reqwest::Client::new()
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

#[tauri::command]
async fn fetch_url_text(url: String) -> Result<String, String> {
  if !url.starts_with("https://") {
    return Err("only https URLs are allowed".into());
  }
  let client = reqwest::Client::builder()
    .timeout(std::time::Duration::from_secs(15))
    .redirect(reqwest::redirect::Policy::limited(5))
    .user_agent("Marginalia/0.1 (fact verification)")
    .build()
    .map_err(|e| e.to_string())?;
  let mut resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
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
  Ok(html_to_text(&String::from_utf8_lossy(&buf)))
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
  use super::html_to_text;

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
