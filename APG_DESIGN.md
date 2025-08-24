# Aura Privacy Gateway (APG) - Architecture & Threat Model

This document outlines the architecture, security design, and privacy controls for the Aura Privacy Gateway (APG). The APG is a critical service designed to ensure all communication between the Aura backend and external AI providers (like OpenRouter) is privacy-preserving and compliant with relevant data protection standards.

**Goal:** To make all Aura↔OpenRouter traffic privacy-safe and standards-aligned by default.

---

## 1. Architectural Diagrams

This section provides a high-level overview of the system architecture and the flow of data through the Aura Privacy Gateway.

### 1.1. C4 Context Diagram

This diagram shows the APG's position within the broader system context, acting as the sole intermediary between the Aura backend and external AI services.

```mermaid
C4Context
  title System Context Diagram for Aura Privacy Gateway (APG)

  Person(user, "User", "Aura user seeking AI-powered insights.")
  System(aura_backend, "Aura Backend", "The main application logic, services, and APIs.")
  System(apg, "Aura Privacy Gateway (APG)", "Splits, redacts, and secures payloads before sending to external services.")
  SystemDb(secure_storage, "Aura Secure Storage", "Encrypted storage for sensitive 'Zone B' user data.")
  System_Ext(open_router, "OpenRouter", "External third-party AI model provider.")

  Rel(user, aura_backend, "Interacts with", "HTTPS")
  Rel(aura_backend, apg, "Sends full prompt for processing", "mTLS")
  Rel(aura_backend, secure_storage, "Stores and retrieves user data")
  Rel(apg, open_router, "Sends scrubbed 'Zone A' prompt", "TLS 1.3")
  Rel_Back(apg, secure_storage, "Temporarily caches/references 'Zone B' data")
  Rel_Back(aura_backend, user, "Returns merged, contextual response")
```

### 1.2. Sequence Diagram

This diagram illustrates the detailed, step-by-step process of how a user request is handled to ensure sensitive data never leaves the Aura security boundary.

```mermaid
sequenceDiagram
  actor User
  participant AuraBackend as Aura Backend
  participant APG as Aura Privacy Gateway
  participant OpenRouter as External AI Provider
  participant AuraSecureStorage as Aura Secure Storage

  User->>+AuraBackend: 1. Send prompt (e.g., journal reflection)
  AuraBackend->>+APG: 2. Forward full payload (prompt + sensitive context)

  APG->>APG: 3. Split payload into Zone A (scrubbed) & Zone B (sensitive)
  APG->>+AuraSecureStorage: 4. Encrypt and cache Zone B data
  AuraSecureStorage-->>-APG: 5. Acknowledge storage

  APG->>+OpenRouter: 6. Send **Zone A only**
  OpenRouter-->>-APG: 7. Return AI response

  APG->>+AuraSecureStorage: 8. Retrieve and decrypt Zone B data
  AuraSecureStorage-->>-APG: 9. Return Zone B data

  APG->>APG: 10. Recombine AI response with Zone B context

  APG-->>-AuraBackend: 11. Return complete, merged response
  AuraBackend-->>-User: 12. Display final response
```

---

## 2. Data Classification Matrix

The APG enforces a strict two-zone model for all data in AI-bound payloads. This ensures that sensitive information is identified and segregated before any external communication.

| Data Category | Zone A (Model-Needed, Scrubbed) | Zone B (Sensitive Context) | Justification |
| :--- | :--- | :--- | :--- |
| **User Content** | Generic, topical questions; anonymized concepts. | Raw journal entries, dream descriptions, full message history, meditation notes, uploaded file content. | Core user-generated content is highly sensitive and is the primary data to be protected. |
| **Identifiers** | None. All identifiers are removed. | `user_id`, `conversation_id`, `device_id`, `circle_id`, `username`, IP addresses. | Identifiers directly link activity to an individual and must be contained. |
| **Timestamps** | None. | `created_at`, `updated_at`, etc. | Timestamps can be used to infer user behavior patterns and location. |
| **Context** | Anonymized context type (e.g., `'journal_reflection'`). | User preferences, full conversation history, resonance tags, circle memberships. | Rich context is sensitive and reveals personal preferences and associations. |
| **Geolocation** | None. | Any explicit or inferred geo-data (e.g., from metadata). | Location data is considered sensitive PII. |
| **System Data** | Abstract system prompts (e.g., "You are a helpful assistant"). | Full system prompts containing usernames or other sensitive context. | System prompts are scrubbed to remove any interpolated sensitive data. |

---

## 3. Cryptography & Key Management

The security of Zone B data is paramount. The following cryptographic standards and key management practices are mandated.

### 3.1. Cryptographic Standards

| Use Case | Specification | Details |
| :--- | :--- | :--- |
| **Mesh Packets** | **AEAD:** Ascon-128 AEAD | Per NIST SP 800-232. Preferred for constrained/mesh environments. 128-bit key, 128-bit nonce. |
| | **Associated Data:** Sigil Header | Binds the header to the payload, preventing tampering or misinterpretation. |
| **Web Backhaul**| **Transport:** TLS 1.3 | All internal and external web traffic must use the latest TLS standard. |
| **Data At-Rest** | **Encryption:** AES-256-GCM | Keys are managed in a dedicated HSM/KMS (e.g., AWS KMS, Google Cloud KMS). |
| **Key Derivation**| **KDF:** Argon2id | Application-level salts are used to protect against rainbow table attacks. |
| **Signatures** | **Algorithm:** Ed25519 | Preferred for high performance and strong security. ECDSA P-256 is an acceptable alternative if required by hardware (e.g., HSMs). |

### 3.2. Key Lifecycle Management

To ensure user privacy and support cryptographic erasure, Zone B data is encrypted with a key hierarchy that is tied to the user.

*   **Creation**:
    1.  When a user is created, a unique, high-entropy master key pair (`UserMasterKey`) is generated for them.
    2.  The `UserMasterKey` is stored in a secure, audited Key Management Service (KMS). It is used only for deriving session keys.
    3.  For each session or interaction requiring Zone B protection, a new session key (`SessionKey`) is derived from the `UserMasterKey` using Argon2id.

*   **Rotation**:
    1.  `SessionKey`s are ephemeral by nature and are destroyed after the request-response cycle is complete, providing forward secrecy.
    2.  `UserMasterKey`s can be rotated on a schedule (e.g., annually) or on-demand in response to a security event. During rotation, a new key is generated, and a secure, one-time process re-encrypts the user's data from the old key to the new one.

*   **Destruction (Cryptographic Erasure)**:
    1.  When a user requests data deletion (the "right to be forgotten"), the associated `UserMasterKey` is cryptographically destroyed.
    2.  Once the `UserMasterKey` is destroyed, all Zone B data encrypted with keys derived from it becomes permanently irrecoverable. This is a fast and secure method to comply with privacy obligations.
    3.  A log of the key destruction event is maintained for auditing purposes, using the hash-chained logging mechanism.

---

## 4. Threat Model (STRIDE)

This threat model analyzes the APG and its surrounding components according to the STRIDE framework.

| Category | Threat | Mitigation |
| :--- | :--- | :--- |
| **Spoofing** | An attacker impersonates the Aura Backend to send malicious requests to the APG, or impersonates the APG to the backend. | **mTLS:** Mutual TLS is enforced for all communication between the Aura Backend and the APG, ensuring both parties are authenticated via trusted certificates. |
| | An attacker impersonates OpenRouter to return malicious data to the APG. | **TLS 1.3 & Certificate Pinning:** The APG initiates all connections to OpenRouter and validates its certificate against a pinned CA/certificate, preventing man-in-the-middle attacks. |
| **Tampering** | An attacker modifies a Zone A payload in transit between the APG and OpenRouter. | **TLS 1.3:** Encrypts the channel, ensuring data integrity. |
| | An attacker modifies a payload between the Aura Backend and the APG. | **mTLS:** The authenticated and encrypted channel prevents tampering. |
| | An attacker modifies the association between a Zone A request and its cached Zone B data. | **AEAD with Associated Data:** The sigil header (containing a unique request ID) is used as Associated Data in the AEAD encryption of Zone B. Any mismatch will cause decryption to fail, preventing incorrect data recombination. |
| **Repudiation**| A user denies making a specific request that incurred cost or had other consequences. | **Hash-Chained Audit Logs:** The APG logs event metadata (e.g., request hash, timestamp, user hash) in a tamper-evident, hash-chained log. These logs can be exposed as verifiable proofs to the user. No sensitive content is logged. |
| **Information Disclosure** | **THE CORE THREAT:** Sensitive Zone B data is exposed to OpenRouter. | **APG Two-Zone Model:** The fundamental design of the APG is the mitigation. By splitting the payload and only sending the scrubbed Zone A, sensitive data is never transmitted externally. |
| | An attacker gains access to encrypted Zone B data at rest. | **HSM/KMS for At-Rest Encryption:** Zone B data is encrypted using keys that are managed in a hardened, audited environment (HSM/KMS), separate from the application infrastructure. |
| | A developer or admin with access to logs can view sensitive user content. | **No Content in Logs:** Only event metadata is logged. All user-generated content is explicitly excluded from logs. |
| **Denial of Service** | An attacker floods the APG with requests, causing high costs at OpenRouter or resource exhaustion at the APG. | **Rate Limiting & Circuit Breakers:** The APG enforces strict rate limiting per user/IP. A circuit breaker pattern is used to automatically halt requests to OpenRouter if it becomes slow or unavailable, preventing cascading failures. |
| **Elevation of Privilege** | An attacker finds a way to bypass APG processing and send a raw, unscrubbed payload to OpenRouter. | **Strict Routing & Egress Policies:** The APG is deployed as a reverse proxy, and network policies (e.g., in a service mesh or cloud environment) must be configured so the main Aura Backend *cannot* make any direct egress calls to the internet. All AI-bound traffic is forced through the APG. |
| | An admin user's credentials are used to access sensitive data of other users. | **Per-User Key Pairs:** Zone B data is encrypted with keys derived from a user-specific master key. An admin cannot decrypt another user's data without compromising the KMS itself. |

---

## 5. Privacy Impact Summary

The APG is a foundational component for ensuring compliance with major data protection regulations. This summary outlines its alignment with specific principles from GDPR and the Australian Privacy Principles (APPs).

### 5.1. GDPR Compliance

*   **Art. 5: Principles relating to processing of personal data**
    *   **Mitigation:** The APG directly enforces data minimization by design. It identifies and separates personal data (Zone B) from the generic data required for processing (Zone A), ensuring that only the minimum necessary data is processed by the external party. Purpose limitation is enforced by preventing sensitive data from being used for model training or other purposes.

*   **Art. 6: Lawfulness of processing**
    *   **Mitigation:** By providing fine-grained control over data flows, the APG enables the platform to robustly honor user consent. Data residency controls (rejecting non-regional routes without opt-in) provide a technical mechanism to enforce the boundaries of consent.

*   **Art. 25: Data protection by design and by default**
    *   **Mitigation:** The APG is the embodiment of "privacy by design." It is an architectural control that builds privacy directly into the system's data flows, rather than relying on policy or ad-hoc implementations. It makes privacy the default, not an exception.

*   **Art. 32: Security of processing**
    *   **Mitigation:** The APG enhances security through multiple technical measures: mandating strong encryption (TLS 1.3, mTLS), enforcing authentication, providing a mechanism for cryptographic erasure, and preventing sensitive data from being logged.

### 5.2. Australian Privacy Principles (APPs) Compliance

*   **APP 1: Open and transparent management of personal information**
    *   **Mitigation:** The APG's architecture provides a clear, auditable boundary. The hash-chained logs create a transparent, verifiable record of data processing events (without logging content), which can be surfaced to users to demonstrate how their data is being handled.

*   **APP 6: Use or disclosure of personal information**
    *   **Mitigation:** The APG's primary function is to prevent the unauthorized disclosure of personal information to third parties. By scrubbing all personal data from payloads sent to OpenRouter, it ensures that information is only used for the primary purpose for which it was collected (providing an AI response) and not disclosed for secondary purposes (like model training).

*   **APP 8: Cross-border disclosure of personal information**
    *   **Mitigation:** The APG is designed with explicit data residency controls. It will inspect the routing of a request and deny by default any processing that would occur outside the user's designated region, unless the user has provided explicit, auditable consent for that disclosure.

*   **APP 11: Security of personal information**
    *   **Mitigation:** The APG takes active steps to secure personal information. It protects against misuse, interference, and loss by encrypting sensitive data (Zone B) and ensuring it never leaves the trusted boundary. It facilitates secure destruction via cryptographic erasure when the information is no longer needed.
