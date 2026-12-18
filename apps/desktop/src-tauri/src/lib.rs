mod agents;
mod db;
mod game;
mod metrics;
#[cfg(test)]
mod ipc_tests;

use std::sync::Mutex;

use tauri::Manager;

use agents::commands::{
    execute_ast_turn, list_agents, request_move, start_agent_session,
    start_custom_model_session, stop_agent_session,
};
use game::tournament::{cancel_local_tournament, get_match_replay, run_local_tournament, RunningTournaments};
use metrics::{system_metrics, SystemMetricsState};
use agents::python_commands::{
    copy_agent_template, end_python_agent_session, get_agents_dir_path, import_python_agent,
    list_python_agents, open_agents_folder, python_agent_make_move, save_agent_template,
    start_python_agent_session, PythonAgentRegistry,
};
use agents::registry::AgentRegistry;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Must be the first plugin: a second launch (e.g. the OS opening
    // tricki://auth/callback) forwards its deep link here and exits.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(AgentRegistry::new())
        .manage(PythonAgentRegistry::new())
        .manage(SystemMetricsState::new())
        .manage(RunningTournaments::default())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            app.manage(Mutex::new(db::init(&app_data_dir)?));
            // Linux (incl. AppImage) and Windows dev builds don't get the scheme
            // from an installer; register it at runtime.
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                if let Err(err) = app.deep_link().register_all() {
                    eprintln!("[deep-link] failed to register tricki:// scheme: {err}");
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_agents,
            start_agent_session,
            request_move,
            stop_agent_session,
            start_custom_model_session,
            execute_ast_turn,
            run_local_tournament,
            cancel_local_tournament,
            get_match_replay,
            system_metrics,
            list_python_agents,
            start_python_agent_session,
            python_agent_make_move,
            end_python_agent_session,
            copy_agent_template,
            get_agents_dir_path,
            open_agents_folder,
            import_python_agent,
            save_agent_template,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
