use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_autostart::init(
      MacosLauncher::LaunchAgent,
      None,
    ))
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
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
