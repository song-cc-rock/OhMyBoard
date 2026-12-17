const { app, BrowserWindow, ipcMain, screen, session, shell } = require('electron')
const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
const path = require('node:path')

let win, worker, pending

function finish(result) {
  if (!pending) return
  clearTimeout(pending.timer)
  pending.resolve(result)
  pending = null
}

function stopWorker() {
  const child = worker
  worker = null
  child?.kill()
  finish({ error: '同步进程未响应，请重试。' })
}

function startWorker() {
  const root = app.isPackaged ? process.resourcesPath : app.getAppPath()
  const python = app.isPackaged ? path.join(root, 'python', 'python.exe') : 'python'
  const child = spawn(python, ['-I', '-X', 'utf8', '-u', path.join(root, 'sync', 'reader.py')], {
    windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']
  })
  const failed = () => { if (worker === child) stopWorker() }
  child.once('error', failed)
  child.once('close', failed)
  child.stdin.on('error', failed)
  createInterface({ input: child.stdout }).on('line', line => {
    if (worker !== child) return
    try { finish(JSON.parse(line)) } catch { failed() }
  })
  return child
}

// 自动同步和手动刷新同时触发时，共用同一次读取。
ipcMain.handle('sync', () => {
  if (pending) return pending.promise
  worker ??= startWorker()
  pending = Promise.withResolvers()
  pending.timer = setTimeout(stopWorker, 60_000)
  worker.stdin.write('sync\n')
  return pending.promise
})

ipcMain.handle('open-thread', async (_, id) => {
  if (typeof id !== 'string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)) return false
  try {
    await shell.openExternal('codex://threads/' + id)
    return true
  } catch { return false }
})

ipcMain.on('window-action', (_, action) => {
  if (action === 'minimize') win.minimize()
  if (action === 'maximize') win.isMaximized() ? win.unmaximize() : win.maximize()
  if (action === 'close') win.close()
})

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  session.defaultSession.webRequest.onBeforeRequest(({ url }, done) => {
    done({ cancel: !url.startsWith('file:') && !url.startsWith('data:') })
  })
  session.defaultSession.setPermissionRequestHandler((_, __, done) => done(false))
  win = new BrowserWindow({
    width: Math.min(width, 1440), height: Math.min(height, 940),
    minWidth: 880, minHeight: 620, frame: false, backgroundColor: '#131415',
    icon: path.join(app.getAppPath(), 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false
    }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.loadFile('dist/index.html')
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.on('before-quit', stopWorker)
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(createWindow)
}
