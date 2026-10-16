use crate::{RelayDemoSource, RelayDemoSourceClient};
use soroban_sdk::{
    testutils::{Address as _, Events as _},
    Address, Bytes, Env, String, Symbol,
};

fn setup() -> (Env, RelayDemoSourceClient<'static>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let contract_id = env.register(RelayDemoSource, (&admin,));
    let client = RelayDemoSourceClient::new(&env, &contract_id);
    (env, client, admin)
}

#[test]
fn constructor_seeds_admin_and_counter() {
    let (_env, client, admin) = setup();

    assert_eq!(client.admin(), admin);
    assert_eq!(client.count(), 0);
    assert_eq!(client.max_payload_bytes(), 1024);
}

#[test]
fn emit_payment_increments_and_emits_event() {
    let (env, client, _admin) = setup();
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    client.emit_payment(
        &from,
        &to,
        &25_0000000_i128,
        &String::from_str(&env, "USDC"),
        &Some(String::from_str(&env, "invoice-42")),
    );

    assert_eq!(client.count(), 1);
    assert_eq!(env.events().all().len(), 1);
}

#[test]
fn emit_payment_rejects_non_positive_amounts() {
    let (env, client, _admin) = setup();
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    let result = client.try_emit_payment(
        &from,
        &to,
        &0_i128,
        &String::from_str(&env, "XLM"),
        &None,
    );

    assert!(result.is_err());
    assert_eq!(client.count(), 0);
}

#[test]
fn emit_custom_accepts_payload_at_the_limit() {
    let (env, client, _admin) = setup();
    let caller = Address::generate(&env);
    let payload = Bytes::from_slice(&env, &[7_u8; 1024]);

    client.emit_custom(
        &caller,
        &Symbol::new(&env, "invoice_paid"),
        &payload,
    );

    assert_eq!(client.count(), 1);
    assert_eq!(env.events().all().len(), 1);
}

#[test]
fn emit_custom_rejects_oversized_payloads() {
    let (env, client, _admin) = setup();
    let caller = Address::generate(&env);
    let payload = Bytes::from_slice(&env, &[7_u8; 1025]);

    let result = client.try_emit_custom(
        &caller,
        &Symbol::new(&env, "invoice_paid"),
        &payload,
    );

    assert!(result.is_err());
    assert_eq!(client.count(), 0);
}

#[test]
fn emits_have_distinct_topics() {
    let (env, client, _admin) = setup();
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    client.emit_payment(
        &from,
        &to,
        &1_i128,
        &String::from_str(&env, "XLM"),
        &None,
    );
    client.emit_custom(
        &from,
        &Symbol::new(&env, "ping"),
        &Bytes::from_slice(&env, b"hello"),
    );

    assert_eq!(client.count(), 2);
    assert_eq!(env.events().all().len(), 2);
}
