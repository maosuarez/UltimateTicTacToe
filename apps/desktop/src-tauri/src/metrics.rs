//! Device metrics for the tournament "View info" panel (openspec change
//! `tournament-series-and-host-console`, design Decision 4).
//!
//! `system_metrics` samples this device's total CPU usage and memory. The
//! `System` handle lives in Tauri state so CPU usage can be computed between
//! two refreshes: the frontend polls every 2 s, which spaces them. The very
//! first sample after start-up therefore reports 0 % CPU. Only CPU and memory
//! are refreshed, never processes or disks.

use std::sync::{Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use sysinfo::System;
use tauri::State;

/// Wire type, mirrored as `DeviceMetricsSample` in packages/types/src/tournament.ts.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceMetrics {
    /// Total CPU usage across cores, 0..=100.
    pub cpu_percent: f32,
    pub mem_used_bytes: u64,
    pub mem_total_bytes: u64,
    /// Epoch milliseconds.
    pub sampled_at: u64,
}

/// Shared `System` handle; managed once in `lib.rs`.
pub struct SystemMetricsState(Mutex<System>);

impl SystemMetricsState {
    pub fn new() -> Self {
        Self(Mutex::new(System::new()))
    }
}

/// Maps raw readings to the wire sample: CPU clamped to 0..=100 (NaN as 0),
/// used memory capped at the total.
fn snapshot(cpu_percent: f32, mem_used_bytes: u64, mem_total_bytes: u64, sampled_at: u64) -> DeviceMetrics {
    let cpu_percent = if cpu_percent.is_finite() { cpu_percent.clamp(0.0, 100.0) } else { 0.0 };
    DeviceMetrics {
        cpu_percent,
        mem_used_bytes: mem_used_bytes.min(mem_total_bytes),
        mem_total_bytes,
        sampled_at,
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
}

/// Samples this device's CPU and memory usage now.
#[tauri::command]
pub fn system_metrics(state: State<'_, SystemMetricsState>) -> DeviceMetrics {
    let mut system = state.0.lock().unwrap_or_else(PoisonError::into_inner);
    system.refresh_cpu_usage();
    system.refresh_memory();
    snapshot(system.global_cpu_usage(), system.used_memory(), system.total_memory(), now_ms())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshot_keeps_valid_readings() {
        let s = snapshot(37.5, 4_000, 16_000, 1_700_000_000_000);
        assert_eq!(
            s,
            DeviceMetrics { cpu_percent: 37.5, mem_used_bytes: 4_000, mem_total_bytes: 16_000, sampled_at: 1_700_000_000_000 }
        );
    }

    #[test]
    fn snapshot_clamps_out_of_range_readings() {
        assert_eq!(snapshot(-1.0, 0, 10, 0).cpu_percent, 0.0);
        assert_eq!(snapshot(250.0, 0, 10, 0).cpu_percent, 100.0);
        assert_eq!(snapshot(f32::NAN, 0, 10, 0).cpu_percent, 0.0);
        assert_eq!(snapshot(10.0, 20, 10, 0).mem_used_bytes, 10);
    }

    #[test]
    fn wire_names_are_camel_case() {
        let json = serde_json::to_value(snapshot(1.0, 2, 3, 4)).unwrap();
        assert_eq!(json, serde_json::json!({ "cpuPercent": 1.0, "memUsedBytes": 2, "memTotalBytes": 3, "sampledAt": 4 }));
    }

    #[test]
    fn a_real_sample_is_consistent() {
        let mut system = System::new();
        system.refresh_cpu_usage();
        system.refresh_memory();
        let s = snapshot(system.global_cpu_usage(), system.used_memory(), system.total_memory(), now_ms());
        assert!(s.mem_total_bytes > 0);
        assert!(s.mem_used_bytes <= s.mem_total_bytes);
        assert!((0.0..=100.0).contains(&s.cpu_percent));
        assert!(s.sampled_at > 0);
    }
}
