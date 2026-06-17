import * as crypto from "crypto";
import type { AgentDIDString, RotationProof } from "./types.ts";
import type { AgentIdentity } from "./AgentIdentity.ts";

const DEFAULT_ROTATION_TTL_SECONDS = 86400;

export class KeyRotation {
  rotate(identity: AgentIdentity): RotationProof {
    const oldPublicKey = identity.publicKey;
    const { publicKey: newPublicKeyDer, privateKey: newPrivateKey } =
      crypto.generateKeyPairSync("ed25519");

    const newPublicKey = newPublicKeyDer.export({ type: "spki", format: "pem" });
    const newPrivateKeyPem = newPrivateKey.export({
      type: "pkcs8",
      format: "pem",
    });

    const oldB64 = Buffer.from(oldPublicKey).toString("base64");
    const newB64 = Buffer.from(newPublicKey).toString("base64");
    const message = `rotate:${oldB64}:${newB64}`;

    const signature = identity.sign(Buffer.from(message));

    const newPublicKeyRaw = newPublicKeyDer.export({ type: "spki", format: "der" });
    const newVerificationKeyId =
      "key-" +
      crypto
        .createHash("sha256")
        .update(newPublicKeyRaw)
        .digest("hex")
        .slice(0, 16);

    const proof: RotationProof = {
      oldPublicKey,
      newPublicKey,
      message,
      signature,
      timestamp: new Date().toISOString(),
    };

    identity.updatePublicKey(newPublicKey, newVerificationKeyId, proof);
    identity.updatePrivateKey(newPrivateKeyPem);

    return proof;
  }

  verifyProof(proof: RotationProof, oldPublicKey: string): boolean {
    try {
      const key = crypto.createPublicKey(oldPublicKey);
      const sigBuf = Buffer.from(proof.signature, "base64");
      return crypto.verify(
        null,
        Buffer.from(proof.message),
        key,
        sigBuf,
      );
    } catch {
      return false;
    }
  }

  checkRotationNeeded(
    identity: AgentIdentity,
    ttlSeconds?: number,
  ): boolean {
    const ttl = ttlSeconds ?? DEFAULT_ROTATION_TTL_SECONDS;
    const history = identity.keyHistory;
    if (history.length === 0) {
      const created = new Date(identity.record.createdAt).getTime();
      return Date.now() - created > ttl * 1000;
    }
    const lastRotation = new Date(
      history[history.length - 1]!.rotatedAt,
    ).getTime();
    return Date.now() - lastRotation > ttl * 1000;
  }
}
