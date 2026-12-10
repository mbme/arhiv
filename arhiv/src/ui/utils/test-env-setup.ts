import 'global-jsdom/register';
global.Event = window.Event; // override nodejs built-in
global.CustomEvent = window.CustomEvent; // use the same DOM realm as document
global.FormData = window.FormData; // override nodejs built-in

window.CONFIG = {
  ...window.CONFIG,
  useLocalStorage: false,
};
