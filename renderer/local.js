const { app } = require("electron");
const chokidar = require("chokidar");
const { spawn } = require("child_process");
const path = require("path");

let watcher;

// This function creates the credential string in the format the CLI expects.
const getCloudinaryUrl = (data) => {
  return `cloudinary://${data.apiKey}:${data.apiSecret}@${data.cldName}`;
};

const startWatcher = (data) => {
  console.log("start watching ", data.localPath);
  let localPath = data.localPath;

  watcher = chokidar.watch(localPath, {
    ignored: /[\/\\]\./, // ignore dotfiles
    persistent: true,
    ignoreInitial: true, // Don't run 'add' on the initial scan
  });

  watcher
    .on("add", (p) => syncFile(p, "upload", data))
    .on("change", (p) => syncFile(p, "upload", data))
    .on("unlink", (p) => syncFile(p, "destroy", data))
    .on("ready", () => {
      console.log("From here can you check for real changes, the initial scan has been completed.");
      initialSync(data); // Perform the initial, full-folder sync.
    });
};

const stopWatcher = () => {
  if (watcher) {
    watcher.close().then(() => console.log("watcher closed"));
  }
};

const initialSync = (data) => {
  const cldFolder = data.cldPath;
  const localFolder = data.localPath;

  const command = `cld sync --push --force "${localFolder}" "${cldFolder}"`;

  const spawnOptions = {
    env: {
      ...process.env,
      CLOUDINARY_URL: getCloudinaryUrl(data),
    },
    shell: true,
  };

  console.log("Running initial sync command:", command);

  const child = spawn(command, [], spawnOptions);

  child.stdout.on("data", (stdoutData) => {
    const message = stdoutData.toString();
    console.log(`initialSync stdout: ${message}`);
    if (data.onStatusUpdate) data.onStatusUpdate(message);
  });

  child.stderr.on("data", (stderrData) => {
    const message = stderrData.toString();
    console.error(`initialSync stderr: ${message}`);
    // The CLI sends progress updates to stderr, so we treat it as a normal message.
    // Actual errors will be identified by the exit code.
    if (data.onStatusUpdate) data.onStatusUpdate(message);
  });


  child.on("close", (code) => {
    const message = `Initial sync finished with code ${code}.`;
    console.log(message);
    if (data.onStatusUpdate) data.onStatusUpdate(message, code !== 0);
  });

  child.on("error", (err) => {
    const message = `Failed to start initial sync process.`;
    console.error(message, err);
    if (data.onStatusUpdate) data.onStatusUpdate(`${message} ${err}`, true);
  });
};

const syncFile = (filePath, action, data) => {
  const cldFolder = data.cldPath;
  const file = path.parse(filePath);
  const publicId = `${cldFolder}/${file.name}`;
  let command = "";

  if (action === "upload") {
    // The individual upload command does not need --push
    // Use --overwrite to avoid prompts if the file exists
    command = `cld upload --overwrite "${filePath}" -f "${cldFolder}"`;
  } else if (action === "destroy") {
    // Use --force to avoid deletion confirmation prompts
    command = `cld destroy --force "${publicId}"`;
  } else {
    return;
  }
  
   const spawnOptions = {
    env: {
      ...process.env,
      CLOUDINARY_URL: getCloudinaryUrl(data),
    },
    shell: true,
  };

  console.log("Running file sync command:", command);
  const child = spawn(command, [], spawnOptions);

  child.stdout.on("data", (stdoutData) => {
    const message = stdoutData.toString();
    console.log(`syncFile stdout for ${filePath}: ${message}`);
    if (data.onStatusUpdate) data.onStatusUpdate(message);
  });

  child.stderr.on("data", (stderrData) => {
    const message = stderrData.toString();
    console.error(`syncFile stderr for ${filePath}: ${message}`);
    if (data.onStatusUpdate) data.onStatusUpdate(message);
  });

  child.on("close", (code) => {
    const message = `Sync action '${action}' for ${filePath} finished with code ${code}.`;
    console.log(message);
    if (data.onStatusUpdate) data.onStatusUpdate(message, code !== 0);
  });

  child.on("error", (err) => {
    const message = `Failed to start syncFile process for ${filePath}.`;
    console.error(message, err);
    if (data.onStatusUpdate) data.onStatusUpdate(`${message} ${err}`, true);
  });
};

module.exports = { startWatcher, stopWatcher };