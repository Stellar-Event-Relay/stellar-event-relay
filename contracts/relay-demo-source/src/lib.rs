#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    Address, Bytes, Env, String, Symbol,
};

/// Upper bound for custom event payloads, in bytes.
pub const MAX_PAYLOAD_BYTES: u32 = 1024;

/// Extend the instance entry when it has fewer than ~1 day of TTL left.
pub const TTL_THRESHOLD: u32 = 17_280;

/// Extend the instance entry to ~30 days.
pub const TTL_EXTEND_TO: u32 = 518_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    Count,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RelayDemoError {
    InvalidAmount = 1,
    InvalidPayload = 2,
    CounterOverflow = 3,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentEmitted {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub amount: i128,
    pub asset_code: String,
    pub memo: Option<String>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CustomEmitted {
    #[topic]
    pub name: Symbol,
    #[topic]
    pub caller: Address,
    pub payload: Bytes,
}

#[contract]
pub struct RelayDemoSource;

#[contractimpl]
impl RelayDemoSource {
    /// The constructor requires the admin's authorization and seeds the counter.
    pub fn __constructor(env: Env, admin: Address) {
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Count, &0_u64);
    }

    /// Emit a payment-shaped event. `from` must authorize the call.
    pub fn emit_payment(
        env: Env,
        from: Address,
        to: Address,
        amount: i128,
        asset_code: String,
        memo: Option<String>,
    ) {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, RelayDemoError::InvalidAmount);
        }

        Self::increment(&env);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        PaymentEmitted {
            from,
            to,
            amount,
            asset_code,
            memo,
        }
        .publish(&env);
    }

    /// Emit a custom event with an opaque payload. `caller` must authorize the call.
    pub fn emit_custom(env: Env, caller: Address, name: Symbol, payload: Bytes) {
        caller.require_auth();
        if payload.len() > MAX_PAYLOAD_BYTES {
            panic_with_error!(&env, RelayDemoError::InvalidPayload);
        }

        Self::increment(&env);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        CustomEmitted {
            name,
            caller,
            payload,
        }
        .publish(&env);
    }

    /// Number of events emitted by this contract instance.
    pub fn count(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    /// The address that authorized the constructor.
    pub fn admin(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .expect("admin is set in the constructor")
    }

    /// Maximum accepted payload size for `emit_custom`.
    pub fn max_payload_bytes() -> u32 {
        MAX_PAYLOAD_BYTES
    }

    fn increment(env: &Env) -> u64 {
        let current = Self::count(env.clone());
        let next = current
            .checked_add(1)
            .unwrap_or_else(|| panic_with_error!(env, RelayDemoError::CounterOverflow));
        env.storage().instance().set(&DataKey::Count, &next);
        next
    }
}

#[cfg(test)]
mod test;
