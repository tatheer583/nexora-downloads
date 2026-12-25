import test from 'node:test';
import assert from 'node:assert/strict';
import { DesktopDatabase, SecretStore } from '../dist/main/core-exports.mjs';

test('Linux refuses insecure or indeterminate storage and preserves the original credential', () => {
  const db = new DesktopDatabase(':memory:');
  try {
    const ws = db.ensureDefaultWorkspace().id;
    const backend = {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => 'gnome_libsecret',
      encryptString: s => Buffer.from(s),
      decryptString: b => b.toString(),
    };
    const original = new SecretStore(db, backend, 'linux');
    assert.equal(original.setSecret(ws, 'test', 'original').osEncrypted, true);
    for (const probe of [undefined, () => 'basic_text', () => 'unknown', () => {throw Error('locked')}]) {
      const blocked = new SecretStore(db, {...backend, getSelectedStorageBackend:probe}, 'linux');
      assert.equal(blocked.hasSecret(ws,'test'), false);
      assert.equal(blocked.setSecret(ws,'test','temporary').osEncrypted, false);
      assert.equal(blocked.getSecret(ws,'test'), 'temporary');
      assert.equal(blocked.listConfiguredNames(ws)[0].osEncrypted,false);
      assert.equal(original.getSecret(ws,'test'),'original');
    }
    assert.equal(new SecretStore(db, backend, 'win32').isOsEncryptionAvailable(), true);
  } finally { db.close(); }
});

import { resolveSafeColabMcpCommand, COLAB_MCP_CONFIG_SNIPPET } from '../dist/main/core-exports.mjs';
test('Colab launch and exported configuration use the reviewed revision', () => {
  const repo = 'git+https://github.com/googlecolab/colab-mcp';
  const pinned = repo + '@b9ab3899e0f1fa493390b1fd6d54aa2e464ecdf1';
  for (const cmd of [undefined, 'colab-mcp', 'uvx '+repo, 'uvx '+pinned]) {
    assert.deepEqual(resolveSafeColabMcpCommand(cmd),{command:'uvx',args:[pinned]});
  }
  assert.deepEqual(JSON.parse(COLAB_MCP_CONFIG_SNIPPET).mcpServers['colab-mcp'].args,[pinned]);
  for (const cmd of ['uvx '+repo+'@main','uvx '+pinned+' --extra', 'python -c code', 'npx package']) {
    assert.throws(()=>resolveSafeColabMcpCommand(cmd));
  }
});
