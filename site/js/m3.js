/* Material 3 look: Material Symbols (Rounded, self-hosted) stand in for Shoelace's default icon set.
   The rest of the code keeps using the old icon names; this maps them. Load before the Shoelace autoloader. */
import { registerIconLibrary } from 'https://cdn.jsdelivr.net/npm/@shoelace-style/shoelace@2.20.1/cdn/utilities/icon-library.js';
const MAP = {
  'x-lg': 'close', 'trash3': 'delete', 'pin-angle': 'keep', 'gear': 'settings', 'zoom-out': 'zoom_out', 'zoom-in': 'zoom_in',
  'upload': 'upload', 'question-circle': 'help', 'link-45deg': 'link', 'lightbulb': 'lightbulb', 'house': 'home',
  'folder2-open': 'folder_open', 'flag': 'flag', 'eye': 'visibility', 'download': 'download', 'chevron-right': 'chevron_right',
  'chevron-left': 'chevron_left', 'chevron-down': 'keyboard_arrow_down', 'chevron-up': 'keyboard_arrow_up', 'check-lg': 'check',
  'arrows-move': 'open_with', 'arrow-counterclockwise': 'undo', 'arrow-clockwise': 'redo', 'diagram-3': 'account_tree', 'sliders2': 'tune', 'pin-fill': 'keep-fill'
};
const base = new URL('assets/icons/', document.baseURI).href;
registerIconLibrary('default', { resolver: name => base + (MAP[name] || name) + '.svg', mutator: svg => svg.setAttribute('fill', 'currentColor') });
