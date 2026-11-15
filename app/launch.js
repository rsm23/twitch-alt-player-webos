(function () {
  'use strict';
  var channel = '';
  try {
    var params = window.webOSSystem && window.webOSSystem.launchParams;
    if (typeof params === 'string') params = JSON.parse(params);
    if (params && typeof params.channel === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(params.channel)) channel = params.channel;
  } catch (error) { /* A launch without parameters opens Twitch's home page. */ }
  setTimeout(function () { document.getElementById('fallback').hidden = false; }, 12000);
  window.location.replace('https://lg.tv.twitch.tv/' + channel);
}());
