const fs = require('fs');
const os = require('os');
const path = require('path');

function loadCredential() {
  const authPath = path.join(os.homedir(), '.config', '.cloudbase', 'auth.json');
  const auth = JSON.parse(fs.readFileSync(authPath, 'utf8'));
  const cred = auth && auth.credential ? auth.credential : {};
  process.env.TENCENTCLOUD_SECRETID = cred.tmpSecretId || '';
  process.env.TENCENTCLOUD_SECRETKEY = cred.tmpSecretKey || '';
  process.env.TENCENTCLOUD_SESSIONTOKEN = cred.tmpToken || '';
  process.env.TCB_ENV = cred.envId || 'cloud1-2g03b7kc5ac8bbb8';
}

async function main() {
  const eventPath = process.argv[2];
  if (!eventPath) {
    throw new Error('Missing event json path.');
  }

  loadCredential();

  const eventRaw = fs.readFileSync(eventPath, 'utf8').replace(/^\uFEFF/, '');
  const event = JSON.parse(eventRaw);
  const admin = require(path.join(__dirname, '..', 'cloudfunctions', 'admin', 'index.js'));
  const result = await admin.main(event, {});
  process.stdout.write(JSON.stringify(result));
}

main().catch((error) => {
  process.stderr.write((error && error.stack) ? error.stack : String(error));
  process.exit(1);
});
