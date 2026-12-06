use serde::Serialize;
use utoipa::ToSchema;

pub const PROTOCOL_VERSION: u16 = 1;

#[derive(Debug, Clone, Serialize, PartialEq, Eq, ToSchema)]
pub struct HealthResponse {
    pub ok: bool,
    pub version: &'static str,
    pub protocol: u16,
}

#[must_use]
pub fn health_response() -> HealthResponse {
    HealthResponse {
        ok: true,
        version: env!("CARGO_PKG_VERSION"),
        protocol: PROTOCOL_VERSION,
    }
}

#[cfg(test)]
mod tests {
    use super::{PROTOCOL_VERSION, health_response};

    #[test]
    fn health_response_contract() {
        let response = health_response();
        assert!(response.ok);
        assert_eq!(response.protocol, PROTOCOL_VERSION);
        assert!(!response.version.is_empty());
    }
}
