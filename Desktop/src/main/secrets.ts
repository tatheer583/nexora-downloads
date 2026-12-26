/**
 * Main-process-only secret storage backed by Electron safeStorage (DPAPI on Windows).
 * Never exposes raw secret values to renderer or analytics.
 */
import type { DesktopDatabase } from './db';

export interface SafeStorageBackend {
  isEncryptionAvailable(): boolean;
  getSelectedStorageBackend?(): string;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export class SecretStore {
  private readonly db: DesktopDatabase;
  private readonly backend: SafeStorageBackend | null;
  private readonly memoryFallback = new Map<string, string>();

  constructor(db: DesktopDatabase, backend: SafeStorageBackend | null = null, private readonly platform: NodeJS.Platform = process.platform) {
    this.db = db;
    this.backend = backend;
  }

  public isOsEncryptionAvailable(): boolean {
    try {
      if (!this.backend?.isEncryptionAvailable()) return false;
      if (this.platform !== 'linux') return true;
      // Unknown, missing or basic_text backends cannot protect a persisted key.
      const selected = this.backend.getSelectedStorageBackend?.();
      return !!selected && ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(selected);
    } catch {
      return false;
    }
  }

  public setSecret(workspaceId: string, name: string, value: string): { stored: boolean; osEncrypted: boolean } {
    const key = `${workspaceId}::${name}`;
    const trimmed = value.trim();
    if (!trimmed) {
      this.deleteSecret(workspaceId, name);
      return { stored: false, osEncrypted: this.isOsEncryptionAvailable() };
    }
    if (this.isOsEncryptionAvailable() && this.backend) {
      const cipher = this.backend.encryptString(trimmed).toString('base64');
      this.db.conn
        .prepare(
          'INSERT OR REPLACE INTO protected_secrets(key, workspace_id, cipher_b64, encrypted_with_os, updated_at) VALUES(?,?,?,1,?)',
        )
        .run(key, workspaceId, cipher, new Date().toISOString());
      this.memoryFallback.delete(key);
      return { stored: true, osEncrypted: true };
    }
    // Never write plaintext secrets to disk when OS encryption is unavailable — keep session-memory only.
    this.memoryFallback.set(key, trimmed);
    return { stored: true, osEncrypted: false };
  }

  public getSecret(workspaceId: string, name: string): string | null {
    const key = `${workspaceId}::${name}`;
    if (this.memoryFallback.has(key)) {
      return this.memoryFallback.get(key) ?? null;
    }
    const row = this.db.conn
      .prepare('SELECT cipher_b64, encrypted_with_os FROM protected_secrets WHERE key = ? AND workspace_id = ?')
      .get(key, workspaceId);
    if (!row) return null;
    if (!this.isOsEncryptionAvailable() || !this.backend) {
      return null;
    }
    try {
      return this.backend.decryptString(Buffer.from(String(row.cipher_b64), 'base64'));
    } catch {
      return null;
    }
  }

  public hasSecret(workspaceId: string, name: string): boolean {
    return this.getSecret(workspaceId, name) !== null;
  }

  /** Profile removal is local. Never delete a connection credential or another model's key. */
  public removeModelProfile(workspaceId: string, id: string): boolean {
    const profile = this.db.transaction(() => {
      const model = this.db.getUserModel(workspaceId, id);
      if (!model) return null;
      if (model.secretKeyName) {
        const shared = this.db.conn.prepare(
          'SELECT 1 FROM user_ai_models WHERE workspace_id=? AND secret_key_name=? AND id<>?'
        ).get(workspaceId, model.secretKeyName, id);
        if (model.secretKeyName !== `um_key_${id}` || shared) {
          throw new Error('Ambiguous credential ownership. Review this profile before removal.');
        }
        this.db.conn.prepare('DELETE FROM protected_secrets WHERE workspace_id=? AND key=?')
          .run(workspaceId, workspaceId + '::' + model.secretKeyName);
      }
      this.db.deleteUserModel(workspaceId, id);
      if (model.isDefault) {
        this.db.conn.prepare(
          "UPDATE workspaces SET default_connector='offline_fixture', default_model='offline-template' WHERE id=? AND default_connector=? AND default_model=?"
        ).run(workspaceId, model.connector, model.modelId);
      }
      return model;
    });
    if (profile?.secretKeyName) this.memoryFallback.delete(`${workspaceId}::${profile.secretKeyName}`);
    return Boolean(profile);
  }

  public deleteSecret(workspaceId: string, name: string): void {
    const key = `${workspaceId}::${name}`;
    this.db.conn.prepare('DELETE FROM protected_secrets WHERE key = ? AND workspace_id = ?').run(key, workspaceId);
    this.memoryFallback.delete(key);
  }

  public clearWorkspaceMemory(workspaceId: string): void {
    const prefix = `${workspaceId}::`;
    for (const key of Array.from(this.memoryFallback.keys())) {
      if (key.startsWith(prefix)) {
        this.memoryFallback.delete(key);
      }
    }
  }

  public listConfiguredNames(workspaceId: string): Array<{ name: string; osEncrypted: boolean; updatedAt: string }> {
    const prefix = `${workspaceId}::`;
    const rows = !this.isOsEncryptionAvailable() ? [] : this.db.conn
      .prepare('SELECT key, encrypted_with_os, updated_at FROM protected_secrets WHERE workspace_id = ?')
      .all(workspaceId);
    const out: Array<{ name: string; osEncrypted: boolean; updatedAt: string }> = rows.filter((r) => !this.memoryFallback.has(String(r.key))).map((r) => ({
      name: String(r.key).slice(prefix.length),
      osEncrypted: Boolean(r.encrypted_with_os),
      updatedAt: String(r.updated_at),
    }));
    for (const k of this.memoryFallback.keys()) {
      if (k.startsWith(prefix)) {
        const name = k.slice(prefix.length);
        if (!out.some((x) => x.name === name)) {
          out.push({ name, osEncrypted: false, updatedAt: new Date().toISOString() });
        }
      }
    }
    return out;
  }
}

export function sanitizeSecretStrings(text: string): string {
  return text.replace(
    /\b(sk-[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{16,}|ghp_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|Bearer\s+[A-Za-z0-9._-]{16,})\b/g,
    '[REDACTED_SECRET]',
  );
}
