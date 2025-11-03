const { electron, ipcRenderer } = require("electron");

const store = {
  get: (key) => ipcRenderer.invoke("electron-store-get", key),
  set: (key, val) => ipcRenderer.invoke("electron-store-set", key, val),
};

const keytar = require("keytar");
const os = require("os");
const placeHolder = "***************************";
var watcher = require("./renderer/local.js");
var appName = "appName";
const keytarAccount = os.userInfo().username;

/*
This module runs the sync window and read and write the confgiration settings.
It uses the local.js functions to perform the sync.
*/

const selectDirBtn = document.getElementById("selectDirectory");
const saveKeysBtn = document.getElementById("saveKeys");
const runSyncBtn = document.getElementById("myBtn");


selectDirBtn.addEventListener("click", async function (event) {
  const data = await ipcRenderer.invoke("open-file-dialog");
  document.getElementById("localFolderPath").value = data;
});


saveKeysBtn.addEventListener("click", function (event) {
  saveForm();
});


runSyncBtn.addEventListener("click", function (event) {
  saveForm();
  start();
});


async function getAppName() {
  appName = await ipcRenderer.invoke("app-name");
}


ipcRenderer.on('stop-sync', function(event) {
  console.log("ipcRenderer stop-sync");
  watcher.stopWatcher();
});


function saveForm() {
  store.set("cloudName", document.getElementById("cloudName").value);
  store.set("apiKey", document.getElementById("apiKey").value);
  setPassword(document.getElementById("apiSecret").value);
  saveConfigForm();
}

function saveConfigForm() {
  store.set(
    "localFolderPath",
    document.getElementById("localFolderPath").value
  );
  store.set("cloudinaryPath", document.getElementById("cloudinaryPath").value);
}


async function readFields() {
  await readApiKeys();
  await readUserConfig();
  await getAppName();
}


async function readApiKeys() {
  document.getElementById("cloudName").value = await store.get("cloudName");
  document.getElementById("apiKey").value = await store.get("apiKey");
  if (await store.get("isApiSecretStored")) {
    document.getElementById("apiSecret").value = placeHolder;
  }
}

async function readUserConfig() {
  document.getElementById("localFolderPath").value = await store.get(
    "localFolderPath"
  );
  document.getElementById("cloudinaryPath").value = await store.get("cloudinaryPath");
}

function setPassword(secret) {
  if (secret && secret != placeHolder) {
    keytar.setPassword(appName, keytarAccount, secret);
    store.set("isApiSecretStored", true);
  }
}

// These helper functions are no longer needed for the start() function
// but we leave them in case they are used elsewhere.
async function getLocalPath() {
  return await store.get("localFolderPath");
}

async function getCldFolderPath() {
  return await store.get("cloudinaryPath");
}

async function getApiKey() {
  return await store.get("apiKey");
}

async function getCldName() {
  return await store.get("cloudName");
}

function updateStatus(message, isError = false) {
  const statusBox = document.getElementById("status-messages");
  if (statusBox) {
    const p = document.createElement("p");
    p.textContent = message;
    if (isError) {
      p.classList.add("error");
    }
    statusBox.appendChild(p);
    statusBox.scrollTop = statusBox.scrollHeight; // Auto-scroll to the latest message
  }
}

async function start() {
  // Await every value we need from storage *before* using it.
  const apiSecret = await keytar.getPassword(appName, keytarAccount);
  const localPath = await store.get("localFolderPath");
  const cldPath = await store.get("cloudinaryPath");
  const apiKey = await store.get("apiKey");
  const cldName = await store.get("cloudName");

  const data = {
    localPath: localPath,
    cldPath: cldPath,
    apiKey: apiKey,
    apiSecret: apiSecret,
    cldName: cldName,
    onStatusUpdate: updateStatus,
  };
  watcher.startWatcher(data);
}

// Run the initial setup
readFields();