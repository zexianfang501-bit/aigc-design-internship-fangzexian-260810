(() => {
  const payload = [222, 44, 91, 181, 164, 107, 135, 134, 11, 33, 203, 157, 8, 219, 135, 121, 115, 249];
  const key = [58, 145, 199, 93, 36, 238, 104];
  const bytes = Uint8Array.from(payload, (value, index) => value ^ key[index % key.length]);
  const copy = new TextDecoder().decode(bytes);
  let checksum = 2166136261;
  for (const character of copy) {
    checksum ^= character.codePointAt(0);
    checksum = Math.imul(checksum, 16777619) >>> 0;
  }
  if (checksum !== 2365804354) throw new Error('authorship integrity check failed');

  const host = document.createElement('div');
  host.id = `credit-${(checksum ^ 0x71a93c2d).toString(36)}`;
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = ':host{position:fixed!important;left:12px!important;bottom:10px!important;z-index:2147483646!important;display:block!important;color:rgba(196,218,244,.46)!important;font:400 12px/1.25 "Microsoft YaHei",sans-serif!important;font-style:normal!important;letter-spacing:.04em!important;white-space:nowrap!important;pointer-events:none!important;user-select:none!important;text-shadow:0 1px 2px rgba(0,0,0,.24)!important}';
  const label = document.createElement('span');
  label.textContent = copy;
  root.append(style, label);

  const mount = () => {
    if (document.body && !host.isConnected) document.body.append(host);
  };
  mount();
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
})();
