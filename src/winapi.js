'use strict';

const koffi = require('koffi');

// ---------------------------------------------------------------------------
// Libraries
// ---------------------------------------------------------------------------
const user32   = koffi.load('user32.dll');
const kernel32 = koffi.load('kernel32.dll');

// ---------------------------------------------------------------------------
// DPI awareness — must happen before any coordinate API calls.
// DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4 (Windows 10 1703+)
// Falls back silently on older Windows.
// ---------------------------------------------------------------------------
try {
  const SetProcessDpiAwarenessContext = user32.func(
    'bool __stdcall SetProcessDpiAwarenessContext(intptr DpiContext)'
  );
  SetProcessDpiAwarenessContext(-4n); // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
} catch (_) {
  // Pre-1703 Windows — coordinate math may be slightly off on mixed-DPI setups
}

// ---------------------------------------------------------------------------
// Structs
// ---------------------------------------------------------------------------
const RECT  = koffi.struct('RECT',  { left: 'int', top: 'int', right: 'int', bottom: 'int' });
const POINT = koffi.struct('POINT', { x: 'int', y: 'int' });

// ---------------------------------------------------------------------------
// EnumWindows callback type
// ---------------------------------------------------------------------------
const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(void *hwnd, intptr lParam)');

// ---------------------------------------------------------------------------
// user32.dll bindings
// ---------------------------------------------------------------------------
const _EnumWindows = user32.func(
  'bool __stdcall EnumWindows(EnumWindowsProc *lpEnumFunc, intptr lParam)'
);

const _GetWindowTextW = user32.func(
  'int __stdcall GetWindowTextW(void *hWnd, void *lpString, int nMaxCount)'
);

const _GetClassNameA = user32.func(
  'int __stdcall GetClassNameA(void *hWnd, void *lpClassName, int nMaxCount)'
);

const _GetWindowRect = user32.func(
  'bool __stdcall GetWindowRect(void *hWnd, _Out_ RECT *lpRect)'
);

const _SetWindowPos = user32.func(
  'bool __stdcall SetWindowPos(void *hWnd, void *hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags)'
);

const _GetCursorPos = user32.func(
  'bool __stdcall GetCursorPos(_Out_ POINT *lpPoint)'
);

const _GetAsyncKeyState = user32.func(
  'short __stdcall GetAsyncKeyState(int vKey)'
);

const _IsWindow = user32.func(
  'bool __stdcall IsWindow(void *hWnd)'
);

const _IsWindowVisible = user32.func(
  'bool __stdcall IsWindowVisible(void *hWnd)'
);

const _GetWindowThreadProcessId = user32.func(
  'uint32 __stdcall GetWindowThreadProcessId(void *hWnd, _Out_ uint32 *lpdwProcessId)'
);

// ---------------------------------------------------------------------------
// kernel32.dll bindings
// ---------------------------------------------------------------------------
const _OpenProcess = kernel32.func(
  'void * __stdcall OpenProcess(uint32 dwDesiredAccess, bool bInheritHandle, uint32 dwProcessId)'
);

const _QueryFullProcessImageNameW = kernel32.func(
  'bool __stdcall QueryFullProcessImageNameW(void *hProcess, uint32 dwFlags, void *lpExeName, _Inout_ uint32 *lpdwSize)'
);

const _CloseHandle = kernel32.func(
  'bool __stdcall CloseHandle(void *hObject)'
);

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const VK_ESCAPE      = 0x1B;
const HWND_TOPMOST   = -1n;   // void* — pass as BigInt in koffi for pointer-sized values
const HWND_NOTOPMOST = -2n;

// SetWindowPos flags
const SWP_NOSIZE     = 0x0001;
const SWP_NOMOVE     = 0x0002;
const SWP_NOZORDER   = 0x0004;
const SWP_NOACTIVATE = 0x0010;

// OpenProcess
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Decode a null-terminated UTF-16LE Buffer into a JS string. */
function decodeUtf16le(buf) {
  let end = 0;
  while (end + 1 < buf.length && !(buf[end] === 0 && buf[end + 1] === 0)) end += 2;
  return buf.slice(0, end).toString('utf16le');
}

// ---------------------------------------------------------------------------
// Exported API wrappers
// ---------------------------------------------------------------------------

function EnumWindows(callback) {
  return _EnumWindows(callback, 0n);
}

function GetWindowTextW(hwnd, cchMax = 512) {
  const buf = Buffer.alloc(cchMax * 2);
  _GetWindowTextW(hwnd, buf, cchMax);
  return decodeUtf16le(buf);
}

function GetClassNameA(hwnd, cchMax = 256) {
  const buf = Buffer.alloc(cchMax);
  _GetClassNameA(hwnd, buf, cchMax);
  const nul = buf.indexOf(0);
  return buf.slice(0, nul === -1 ? cchMax : nul).toString('utf8');
}

function GetWindowRect(hwnd) {
  const rect = [{ left: 0, top: 0, right: 0, bottom: 0 }];
  _GetWindowRect(hwnd, rect);
  return rect[0];
}

function SetWindowPos(hwnd, hwndInsertAfter, x, y, cx, cy, flags) {
  // hwndInsertAfter may be null (treated as 0 / HWND_TOP) or a BigInt sentinel
  return _SetWindowPos(hwnd, hwndInsertAfter, x, y, cx, cy, flags);
}

function GetCursorPos() {
  const pt = [{ x: 0, y: 0 }];
  _GetCursorPos(pt);
  return pt[0];
}

function GetAsyncKeyState(vKey) {
  return _GetAsyncKeyState(vKey);
}

function IsWindow(hwnd) {
  return _IsWindow(hwnd);
}

function IsWindowVisible(hwnd) {
  return _IsWindowVisible(hwnd);
}

function GetWindowThreadProcessId(hwnd) {
  const pid = [0];
  _GetWindowThreadProcessId(hwnd, pid);
  return pid[0];
}

function OpenProcess(pid) {
  return _OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
}

function QueryFullProcessImageNameW(hProcess) {
  const size = [1024];
  const buf  = Buffer.alloc(1024 * 2);
  const ok   = _QueryFullProcessImageNameW(hProcess, 0, buf, size);
  return ok ? decodeUtf16le(buf) : null;
}

function CloseHandle(handle) {
  return _CloseHandle(handle);
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
module.exports = {
  // Win32 wrappers
  EnumWindows,
  GetWindowTextW,
  GetClassNameA,
  GetWindowRect,
  SetWindowPos,
  GetCursorPos,
  GetAsyncKeyState,
  IsWindow,
  IsWindowVisible,
  GetWindowThreadProcessId,
  OpenProcess,
  QueryFullProcessImageNameW,
  CloseHandle,
  // koffi callback prototype (needed in finder.js)
  EnumWindowsProc,
  // Constants
  VK_ESCAPE,
  HWND_TOPMOST,
  HWND_NOTOPMOST,
  SWP_NOSIZE,
  SWP_NOMOVE,
  SWP_NOZORDER,
  SWP_NOACTIVATE,
};
