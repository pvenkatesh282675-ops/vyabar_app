/* VyaparLocal — drive.js — Google Drive Sync */
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID_HERE';
const API_KEY = 'YOUR_GOOGLE_API_KEY_HERE';
const SCOPES = 'https://www.googleapis.com/auth/drive.appdata';
const FILE_NAME = 'vyapar_data.json';
window.driveReady = false;
let tokenClient, accessToken = null, driveFileId = null;

function initDrive() {
  try {
    google.accounts.id.initialize({ client_id: CLIENT_ID });
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPES,
      callback: async (resp) => {
        if (resp.error) { console.error(resp); return; }
        accessToken = resp.access_token;
        window.driveReady = true;
        updateDriveUI(true);
        await loadFromDrive();
      }
    });
  } catch(e) { console.log('Drive not available'); }
}

function signInWithDrive() {
  if (!tokenClient) return;
  tokenClient.requestAccessToken({ prompt: 'consent' });
}

function signOut() {
  if (accessToken) google.accounts.oauth2.revoke(accessToken, () => {});
  accessToken = null; window.driveReady = false; driveFileId = null;
  updateDriveUI(false);
  toast('Disconnected from Google Drive', 'success');
}

function updateDriveUI(connected) {
  const nc = document.getElementById('driveNotConnected');
  const c = document.getElementById('driveConnected');
  const icon = document.getElementById('driveIcon');
  const label = document.getElementById('driveLabel');
  if (connected) {
    if (nc) nc.classList.add('hidden');
    if (c) c.classList.remove('hidden');
    if (icon) icon.textContent = '☁️';
    if (label) label.textContent = 'Drive Connected';
  } else {
    if (nc) nc.classList.remove('hidden');
    if (c) c.classList.add('hidden');
    if (icon) icon.textContent = '💾';
    if (label) label.textContent = 'Local Only';
  }
}

async function syncToDrive() {
  if (!accessToken) return;
  try {
    const content = JSON.stringify(DB);
    if (driveFileId) {
      await fetch(`https://www.googleapis.com/upload/drive/v3/files/${driveFileId}?uploadType=media`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: content
      });
    } else {
      const meta = await fetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder', {
        headers: { Authorization: `Bearer ${accessToken}` }
      }).then(r => r.json());
      const existing = meta.files?.find(f => f.name === FILE_NAME);
      if (existing) { driveFileId = existing.id; }
      else {
        const created = await fetch('https://www.googleapis.com/drive/v3/files', {
          method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] })
        }).then(r => r.json());
        driveFileId = created.id;
      }
      await fetch(`https://www.googleapis.com/upload/drive/v3/files/${driveFileId}?uploadType=media`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: content
      });
    }
    DB.lastSync = new Date().toISOString();
    const el = document.getElementById('lastSyncTime');
    if (el) el.textContent = 'Last sync: ' + new Date().toLocaleString('en-IN');
    toast('Synced to Google Drive ✓', 'success');
  } catch(e) { console.error('Drive sync error', e); toast('Sync failed. Check connection.', 'error'); }
}

async function loadFromDrive() {
  if (!accessToken) return;
  try {
    const meta = await fetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder', {
      headers: { Authorization: `Bearer ${accessToken}` }
    }).then(r => r.json());
    const file = meta.files?.find(f => f.name === FILE_NAME);
    if (!file) return;
    driveFileId = file.id;
    const content = await fetch(`https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    }).then(r => r.json());
    if (content && content.invoices) {
      const localSync = DB.lastSync ? new Date(DB.lastSync) : new Date(0);
      const driveSync = content.lastSync ? new Date(content.lastSync) : new Date(0);
      if (driveSync > localSync) { DB = {...DB,...content}; saveDB(); showPage('dashboard'); toast('Data loaded from Drive ✓', 'success'); }
    }
  } catch(e) { console.error('Drive load error', e); }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('signInBtn')?.addEventListener('click', signInWithDrive);
  document.getElementById('settingsSignIn')?.addEventListener('click', signInWithDrive);
  setTimeout(initDrive, 1000);
});
