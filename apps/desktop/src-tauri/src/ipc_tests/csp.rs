//! Guards the webview CSP: an inline script in this webview could call every
//! native command. `style-src 'unsafe-inline'` is an accepted risk (the UI uses
//! inline styles).

fn directive(csp: &str, name: &str) -> Vec<String> {
    csp.split(';')
        .map(|d| d.split_whitespace().map(str::to_string).collect::<Vec<_>>())
        .find(|d| d.first().is_some_and(|n| n == name))
        .unwrap_or_else(|| panic!("the CSP has no {name}"))
        .split_off(1)
}

#[test]
fn csp_allows_no_inline_or_evaluated_scripts() {
    let config: serde_json::Value = serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
    let csp = config["app"]["security"]["csp"].as_str().expect("the CSP must be a string");

    assert_eq!(directive(csp, "script-src"), ["'self'"]);
    assert_eq!(directive(csp, "object-src"), ["'none'"]);
    assert_eq!(directive(csp, "base-uri"), ["'self'"]);
    assert_eq!(directive(csp, "frame-ancestors"), ["'none'"]);
}
