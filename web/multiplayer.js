/* Spot Showdown — online client: hosted public games, quick match, private codes, lobby scenes. */
(function () {
  "use strict";
  const SS = window.SS, W = SS.W, H = SS.H;
  const HEARTBEAT_MS = 25000;
  // Free WebSocket hosts can take a while to wake after inactivity.
  const CONNECT_TIMEOUT_MS = 60000;
  const RESUME_TIMEOUT_MS = 10000;
  const GRACE_MS = 30000;
  const BACKOFF_MS = [0, 1000, 2000, 4000, 8000];

  let socket = null, status = "", roomCode = "", playerIndex = -1, active = false;
  let connecting = false, openTimer = 0, heartbeat = 0, lastError = "";
  let token = "", intentionalClose = false, reconnectTimer = 0, reconnectUntil = 0, reconnectAttempts = 0;
  // lobby / hosting state
  let browsing = false, joining = false, lobbyTimer = 0, lastRecv = 0;
  const lobby = { rooms: [], loaded: false, page: 0 };
  let waitingInfo = { public: false, quick: false, kicks: 5, shot: 10 };
  const LOBBY_REFRESH_MS = 4000;
  const LOBBY_PAGE = 5;

  function rawUrl() {
    return String(SS.prefs.multiplayerUrl || window.SPOTSHOWDOWN_MULTIPLAYER_URL || "").trim();
  }

  // Accept what people actually paste: a bare host, https://, or wss://.
  function normalizeUrl(value) {
    let s = String(value || "").trim();
    if (!s) return "";
    if (/^https:\/\//i.test(s)) s = "wss://" + s.slice(8);
    else if (/^http:\/\//i.test(s)) s = "ws://" + s.slice(7);
    else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "wss://" + s;
    return s.replace(/\/+$/, "");
  }

  function url() { return normalizeUrl(rawUrl()); }

  function allowed(address) {
    if (!address) return false;
    let parsed;
    try { parsed = new URL(address); } catch (e) { return false; }
    if (!parsed.hostname) return false;
    if (parsed.protocol === "wss:") return true;
    // Insecure sockets are for desktop/local testing only; Android blocks cleartext.
    if (parsed.protocol === "ws:") return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(parsed.hostname);
    return false;
  }

  function prettyAddress() {
    const address = url();
    if (!address) return "ENTER YOUR WSS RELAY ADDRESS";
    try { return new URL(address).host; } catch (e) { return address; }
  }

  function cleanCode(value) {
    return String(value || "").toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 6);
  }

  function setStatus(value) { status = value; SS.setFade(); }
  function busy() { return active || connecting; }

  function send(payload) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    try {
      socket.send(JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearTimers() {
    if (openTimer) { clearTimeout(openTimer); openTimer = 0; }
    if (heartbeat) { clearInterval(heartbeat); heartbeat = 0; }
  }

  function clearReconnectTimer() {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = 0; }
  }

  function closeSocket(notify) {
    const old = socket;
    socket = null;
    clearTimers();
    if (!old) return;
    try {
      if (notify && old.readyState === WebSocket.OPEN) old.send(JSON.stringify({ type: "quit" }));
    } catch (e) { /* ignore */ }
    try { old.close(); } catch (e) { /* ignore */ }
  }

  function stopLobbyTimer() {
    if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = 0; }
  }

  function closeConnection(notify) {
    intentionalClose = true;
    active = false;
    connecting = false;
    browsing = false;
    joining = false;
    stopLobbyTimer();
    clearReconnectTimer();
    reconnectUntil = 0;
    reconnectAttempts = 0;
    token = "";
    closeSocket(notify);
    roomCode = "";
    playerIndex = -1;
  }

  function failReconnect(msg) {
    clearReconnectTimer();
    reconnectUntil = 0;
    reconnectAttempts = 0;
    active = false;
    connecting = false;
    token = "";
    roomCode = "";
    playerIndex = -1;
    setStatus(msg || "COULD NOT RECONNECT");
    if (SS.matchActions && SS.matchActions.peerLeft) SS.matchActions.peerLeft();
  }

  function scheduleReconnect() {
    if (intentionalClose || !active || !roomCode || !token) {
      failReconnect("CONNECTION CLOSED");
      return;
    }
    const now = Date.now();
    if (!reconnectUntil) reconnectUntil = now + GRACE_MS;
    if (now >= reconnectUntil) {
      failReconnect("COULD NOT RECONNECT");
      return;
    }
    if (SS.matchActions && SS.matchActions.setReconnecting) {
      SS.matchActions.setReconnecting();
    }
    setStatus("RECONNECTING TO ROOM " + roomCode + "...");
    const delay = BACKOFF_MS[Math.min(reconnectAttempts, BACKOFF_MS.length - 1)];
    reconnectAttempts++;
    clearReconnectTimer();
    reconnectTimer = setTimeout(function () {
      reconnectTimer = 0;
      if (Date.now() >= reconnectUntil) {
        failReconnect("COULD NOT RECONNECT");
        return;
      }
      connect(null, null, true);
    }, delay);
  }

  function retryNow() {
    if (!active || !roomCode || !token || intentionalClose) return;
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
    clearReconnectTimer();
    connect(null, null, true);
  }

  function connect(action, args, isResume) {
    const address = url();
    if (!address) { setStatus("SET YOUR RELAY URL FIRST"); return; }
    if (!allowed(address)) { setStatus("USE A wss://URL — ws:// IS LOCAL TESTING ONLY"); return; }
    if (connecting) return;

    if (!isResume) {
      closeConnection(false);
      intentionalClose = false;
      active = true;
    } else {
      closeSocket(false);
    }
    connecting = true;
    lastError = "";
    setStatus(isResume ? "RECONNECTING..." : "CONNECTING — THE RELAY MAY BE WAKING UP...");

    let ws;
    try { ws = new WebSocket(address); }
    catch (e) {
      connecting = false;
      if (isResume) scheduleReconnect();
      else { active = false; setStatus("COULD NOT REACH THE RELAY"); }
      return;
    }
    socket = ws;

    const timeoutMs = isResume ? RESUME_TIMEOUT_MS : CONNECT_TIMEOUT_MS;
    openTimer = setTimeout(function () {
      if (socket !== ws) return;
      lastError = "timeout";
      try { ws.close(); } catch (e) { /* ignore */ }
      if (connecting) {
        connecting = false;
        socket = null;
        if (isResume) {
          scheduleReconnect();
        } else {
          active = false;
          setStatus("RELAY DID NOT ANSWER — CHECK THE URL");
        }
      }
    }, timeoutMs);

    ws.onopen = function () {
      if (socket !== ws) return;
      clearTimers();
      connecting = false;
      lastError = "";
      lastRecv = Date.now();
      heartbeat = setInterval(function () {
        if (socket !== ws || ws.readyState !== WebSocket.OPEN) return;
        // The relay answers every ping. Two silent beats means the link is dead
        // even though the socket still claims to be open (common on mobile data).
        if (Date.now() - lastRecv > HEARTBEAT_MS * 2 + 5000) {
          try { ws.close(); } catch (e) { /* ignore */ }
          return;
        }
        try { ws.send(JSON.stringify({ type: "ping" })); } catch (e) { /* ignore */ }
      }, HEARTBEAT_MS);

      if (isResume) {
        send({ type: "resume", room: roomCode, token: token });
        setStatus("RECONNECTING...");
        return;
      }

      const me = { name: SS.prefs.p1Name, num: SS.prefs.p1Num, kit: SS.prefs.p1Kit };
      const rules = { kicksPerSide: SS.prefs.kicksPerSide, shotSeconds: SS.prefs.shotSeconds };
      if (action === "create") {
        const pub = !!(args && args.public);
        waitingInfo = { public: pub, quick: false, kicks: rules.kicksPerSide, shot: rules.shotSeconds };
        send(Object.assign({ type: "create", name: me.name, num: me.num, kit: me.kit, public: pub }, rules));
        setStatus(pub ? "OPENING YOUR GAME..." : "CREATING PRIVATE ROOM...");
      } else if (action === "quick") {
        send(Object.assign({ type: "quick", name: me.name, num: me.num, kit: me.kit }, rules));
        setStatus("SEARCHING FOR AN OPPONENT...");
      } else if (action === "browse") {
        browsing = true;
        active = false;
        lobby.loaded = false;
        send({ type: "list" });
        stopLobbyTimer();
        lobbyTimer = setInterval(function () { if (browsing && !joining) send({ type: "list" }); }, LOBBY_REFRESH_MS);
        setStatus("LOOKING FOR OPEN GAMES...");
      } else {
        const code = cleanCode(args && args.room);
        if (code.length !== 6) { setStatus("ROOM CODES ARE SIX CHARACTERS"); closeConnection(false); return; }
        send({ type: "join", room: code, name: me.name, num: me.num, kit: me.kit });
        setStatus("JOINING ROOM " + code + "...");
      }
    };

    ws.onmessage = function (event) {
      if (socket !== ws) return;
      lastRecv = Date.now();
      let message;
      try { message = JSON.parse(event.data); } catch (e) { return; }
      receive(message);
    };

    ws.onerror = function () {
      if (socket !== ws) return;
      lastError = "error";
      if (!reconnectUntil) setStatus("CONNECTION ERROR — CHECK THE RELAY URL");
    };

    ws.onclose = function () {
      if (socket !== ws) return;
      socket = null;
      connecting = false;
      clearTimers();
      if (!intentionalClose && active && roomCode && token) {
        scheduleReconnect();
        return;
      }
      stopLobbyTimer();
      if (browsing) {
        browsing = false;
        joining = false;
        active = false;
        setStatus("LOST THE RELAY — GO BACK AND TRY AGAIN");
        return;
      }
      active = false;
      setStatus(lastError === "timeout" ? "RELAY DID NOT ANSWER — CHECK THE URL"
        : lastError ? "COULD NOT REACH THE RELAY" : "CONNECTION CLOSED");
      if (SS.matchActions && SS.matchActions.peerLeft) SS.matchActions.peerLeft();
    };
  }

  function matchData(message) {
    const state = message.state || {};
    return {
      mode: "online",
      playerIndex: message.player == null ? playerIndex : message.player,
      room: message.room || roomCode,
      names: state.names || [SS.prefs.p1Name, "OPPONENT"],
      nums: state.nums || [SS.prefs.p1Num, 9],
      kits: state.kits || [SS.prefs.p1Kit, SS.prefs.p2Kit],
      kicksPerSide: state.kicksPerSide || SS.prefs.kicksPerSide || 5,
      shotSeconds: state.shotSeconds || SS.prefs.shotSeconds || 10,
      powers: state.powers || [2, 2]
    };
  }

  function waitingText() {
    if (waitingInfo.quick) return "SEARCHING FOR AN OPPONENT...";
    if (waitingInfo.public) return "GAME LISTED — WAITING FOR A CHALLENGER";
    return "WAITING FOR A FRIEND — SHARE THE CODE";
  }

  function receive(message) {
    const type = message.type;
    if (type === "waiting") {
      roomCode = message.room || "";
      playerIndex = message.player == null ? 0 : message.player;
      token = message.token || token;
      clearReconnectTimer();
      reconnectUntil = 0;
      reconnectAttempts = 0;
      connecting = false;
      active = true;
      browsing = false;
      stopLobbyTimer();
      waitingInfo = {
        public: !!message.public, quick: !!message.quick,
        kicks: message.kicksPerSide || waitingInfo.kicks, shot: message.shotSeconds || waitingInfo.shot
      };
      setStatus(waitingText());
    } else if (type === "rooms") {
      lobby.rooms = Array.isArray(message.rooms) ? message.rooms.slice(0, 20) : [];
      lobby.loaded = true;
      if (lobby.page * LOBBY_PAGE > Math.max(0, lobby.rooms.length - 1)) lobby.page = 0;
      if (!joining) setStatus(lobby.rooms.length ? "TAP A GAME TO JOIN" : "NO OPEN GAMES RIGHT NOW");
    } else if (type === "emote") {
      if (SS.matchActions && SS.matchActions.emote && SS.getMatch() && SS.getMatch().mode === "online") {
        SS.matchActions.emote(message.id);
      }
    } else if (type === "start") {
      browsing = false;
      joining = false;
      stopLobbyTimer();
      if (message.player != null) playerIndex = message.player;
      if (message.room) roomCode = message.room;
      token = message.token || token;
      clearReconnectTimer();
      reconnectUntil = 0;
      reconnectAttempts = 0;
      connecting = false;
      active = true;
      setStatus("MATCH STARTED");
      SS.go("match", matchData(message));
    } else if (type === "resumed") {
      if (message.player != null) playerIndex = message.player;
      if (message.room) roomCode = message.room;
      token = message.token || token;
      clearReconnectTimer();
      reconnectUntil = 0;
      reconnectAttempts = 0;
      connecting = false;
      active = true;
      if (message.status === "waiting") {
        setStatus(waitingText());
        if (SS.current() !== "multiplayer") SS.go("multiplayer");
      } else {
        setStatus("RECONNECTED");
        if (SS.current() !== "match" || !SS.getMatch() || SS.getMatch().mode !== "online") {
          SS.go("match", matchData(message));
        }
        if (SS.matchActions && SS.matchActions.onlineResume) {
          SS.matchActions.onlineResume(message);
        }
      }
    } else if (type === "peer_offline") {
      setStatus("OPPONENT RECONNECTING...");
      if (SS.matchActions && SS.matchActions.peerOffline) {
        SS.matchActions.peerOffline(message.grace || 30);
      }
    } else if (type === "peer_online") {
      setStatus("OPPONENT IS BACK");
      if (SS.matchActions && SS.matchActions.peerOnline) {
        SS.matchActions.peerOnline();
      }
    } else if (type === "resolved") {
      if (SS.matchActions && SS.getMatch() && SS.getMatch().mode === "online") {
        SS.matchActions.remoteResolved(message);
      }
    } else if (type === "kick") {
      if (SS.matchActions && SS.getMatch() && SS.getMatch().mode === "online") {
        SS.matchActions.onlineKick(message.state);
      }
    } else if (type === "rematch_wait") {
      if (SS.matchActions && SS.matchActions.opponentRematch) SS.matchActions.opponentRematch();
      setStatus("OPPONENT WANTS A REMATCH");
    } else if (type === "peer_left") {
      clearReconnectTimer();
      reconnectUntil = 0;
      reconnectAttempts = 0;
      token = "";
      active = false;
      connecting = false;
      setStatus("OPPONENT LEFT THE ROOM");
      if (SS.matchActions && SS.matchActions.peerLeft) SS.matchActions.peerLeft();
      closeSocket(false);
      roomCode = "";
      playerIndex = -1;
    } else if (type === "error" && message.lobby && browsing) {
      joining = false;
      setStatus(String(message.message || "THAT GAME IS GONE"));
      send({ type: "list" });
    } else if (type === "error") {
      stopLobbyTimer();
      browsing = false;
      joining = false;
      clearReconnectTimer();
      reconnectUntil = 0;
      reconnectAttempts = 0;
      token = "";
      active = false;
      connecting = false;
      setStatus(String(message.message || "MULTIPLAYER ERROR"));
      if (SS.matchActions && SS.matchActions.peerLeft) SS.matchActions.peerLeft();
      closeSocket(false);
      roomCode = "";
      playerIndex = -1;
    }
    // "pong" is a silent keepalive acknowledgement.
  }

  SS.multiplayer = {
    // Host a game. Public games are listed for anyone; private ones need the code.
    createRoom: function (isPublic) {
      if (busy()) return;
      connect("create", { public: !!isPublic });
    },
    quickMatch: function () {
      if (busy()) return;
      connect("quick", {});
    },
    browse: function () {
      if (busy() && !browsing) return;
      if (browsing && socket && socket.readyState === WebSocket.OPEN) { send({ type: "list" }); return; }
      connect("browse", {});
    },
    stopBrowse: function () { if (browsing) closeConnection(true); },
    refresh: function () { if (browsing) send({ type: "list" }); },
    joinFromLobby: function (code) {
      if (!browsing || joining || !socket || socket.readyState !== WebSocket.OPEN) return;
      joining = true;
      stopLobbyTimer();
      const me = { name: SS.prefs.p1Name, num: SS.prefs.p1Num, kit: SS.prefs.p1Kit };
      send({ type: "join", room: cleanCode(code), name: me.name, num: me.num, kit: me.kit });
      setStatus("JOINING " + cleanCode(code) + "...");
    },
    joinRoom: function (code) {
      if (busy()) return;
      const cleaned = cleanCode(code);
      if (cleaned.length !== 6) { setStatus("ENTER THE SIX-CHARACTER ROOM CODE"); return; }
      connect("join", { room: cleaned });
    },
    submit: function (role, zone, power) {
      const payload = { type: "choice", role: role, zone: zone };
      if (role === "shot" && power) payload.power = true;
      return send(payload);
    },
    emote: function (id) { return send({ type: "emote", id: id }); },
    readyNext: function () { return send({ type: "ready" }); },
    rematch: function () { return send({ type: "rematch" }); },
    leave: function () { closeConnection(true); },
    retryNow: retryNow,
    dropForTest: function () { if (socket) { try { socket.close(); } catch (e) {} } },
    status: function () { return status; },
    room: function () { return roomCode; },
    player: function () { return playerIndex; },
    lobby: function () { return { rooms: lobby.rooms.slice(), loaded: lobby.loaded, joining: joining, browsing: browsing }; },
    waitingInfo: function () { return Object.assign({}, waitingInfo); },
    configured: function () { return allowed(url()); },
    address: url,
    normalize: normalizeUrl,
    prettyAddress: prettyAddress
  };

  function dots(now) { return ".".repeat(1 + Math.floor(now / 400) % 3); }

  function openUrlEditor(y) {
    SS.openTextInput({
      x: 20, y: y, w: 200, h: 26, value: rawUrl(), maxLength: 160,
      fallback: "", sanitize: false, uppercase: false, inputmode: "url",
      onSave: function (value) {
        const address = normalizeUrl(value);
        if (!address) {
          SS.prefs.multiplayerUrl = "";
          SS.savePrefs();
          setStatus("RELAY URL CLEARED");
          return;
        }
        if (!allowed(address)) {
          setStatus("INVALID URL — USE wss://YOUR-HOST");
          SS.toast("USE A wss:// URL");
          return;
        }
        SS.prefs.multiplayerUrl = address;
        SS.savePrefs();
        setStatus("RELAY SAVED — HOST OR FIND A GAME");
        SS.toast("RELAY URL SAVED");
      }
    });
  }

  function ruleChips(ctx, y, pub, kicks, shot) {
    const chips = [pub ? "PUBLIC" : "PRIVATE", kicks + " KICKS", shot + "S CLOCK"];
    const cols = [pub ? C.cyan : C.purple, C.gold, C.green];
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 74;
      PX.rect(ctx, x, y, 68, 16, "#12203c");
      PX.frame(ctx, x, y, 68, 16, cols[i], 1);
      drawText(ctx, chips[i], x + 34, y + 5, 1, cols[i], { align: "center", shadow: false });
    }
  }

  SS.scenes.multiplayer = {
    enter: function () {
      if ((!socket || socket.readyState > WebSocket.OPEN) && !reconnectUntil) {
        active = false;
        connecting = false;
        browsing = false;
        roomCode = "";
        playerIndex = -1;
        status = SS.multiplayer.configured()
          ? "HOST A GAME OR JOIN ONE"
          : "ONLINE PLAY NEEDS A wss:// RELAY URL";
      }
    },

    draw: function (ctx, now) {
      SS.bg(ctx, now); ctx.globalAlpha = 0.9; PX.rect(ctx, 0, 0, W, H, "#050914"); ctx.globalAlpha = 1;
      SS.header(ctx, "ONLINE", { onBack: function () { closeConnection(true); SS.go("menu"); } });
      const configured = SS.multiplayer.configured();
      const p = SS.prefs;
      const hosting = !!roomCode && active;
      const searching = !hosting && busy();

      if (hosting) {
        // ---- your open game ----
        const info = waitingInfo;
        SS.panel(ctx, 12, 44, 216, 150, info.public ? C.cyan : C.purple, C.panel);
        PX.rect(ctx, 12, 44, 216, 3, info.public ? C.cyan : C.purple);
        drawText(ctx, info.quick ? "QUICK MATCH" : info.public ? "YOUR PUBLIC GAME" : "YOUR PRIVATE ROOM", 120, 56, 1, C.muted, { align: "center", shadow: false });
        drawText(ctx, roomCode, 120, 74, 3, C.gold, { align: "center" });
        drawText(ctx, "WAITING" + dots(now), 120, 106, 1, C.cyan, { align: "center", shadow: false });
        ruleChips(ctx, 122, info.public, info.kicks, info.shot);
        SS.paragraph(ctx, info.quick ? "YOU WILL START THE MOMENT SOMEONE ELSE SEARCHES."
          : info.public ? "STRANGERS CAN SEE AND JOIN YOUR GAME FROM THE OPEN GAMES LIST."
          : "SHARE THE CODE. ONLY SOMEONE WITH IT CAN JOIN.", 22, 146, 196, C.ink, 1, 11);
        SS.button(ctx, {
          x: 12, y: 204, w: 104, h: 38, label: "COPY CODE", color: C.cyan, accent: C.cyan,
          action: function () {
            if (SS.copyText(roomCode)) SS.toast("CODE COPIED"); else SS.toast(roomCode);
          }
        });
        SS.button(ctx, {
          x: 124, y: 204, w: 104, h: 38, label: "CANCEL", color: C.red,
          action: function () { closeConnection(true); setStatus("GAME CLOSED"); }, sound: "back"
        });
        drawText(ctx, "UNJOINED GAMES CLOSE AFTER 15 MIN", 120, 258, 1, C.muted, { align: "center", shadow: false });
        drawText(ctx, "LEAVE AND RETURN WITHIN 30 SECONDS", 120, 272, 1, C.goldDark, { align: "center", shadow: false });
        return;
      }

      SS.panel(ctx, 12, 42, 216, 40, C.line, C.panel);
      SS.paragraph(ctx, searching ? (status || "CONNECTING") : (status || ""), 22, 49, 196, C.ink, 1, 11);

      if (searching) {
        drawText(ctx, "CONNECTING" + dots(now), 120, 110, 1, C.cyan, { align: "center", shadow: false });
        SS.button(ctx, {
          x: 12, y: 130, w: 216, h: 40, label: "CANCEL", color: C.red,
          action: function () { closeConnection(true); setStatus("CANCELLED"); }, sound: "back"
        });
        drawText(ctx, "FREE RELAYS CAN TAKE A MINUTE TO WAKE UP", 120, 184, 1, C.muted, { align: "center", shadow: false });
        return;
      }

      const ok = configured;
      SS.button(ctx, {
        x: 12, y: 90, w: 216, h: 46, label: "QUICK MATCH", sub: ok ? "FIND ANYONE · STANDARD RULES" : "SET A RELAY URL FIRST",
        accent: C.gold, icon: "duel", disabled: !ok,
        action: function () { SS.multiplayer.quickMatch(); }
      });
      SS.button(ctx, {
        x: 12, y: 142, w: 216, h: 46, label: "HOST A GAME",
        sub: (p.hostPublic ? "PUBLIC" : "PRIVATE") + " · " + p.kicksPerSide + " KICKS · " + p.shotSeconds + "S",
        accent: C.cyan, iconColor: C.cyan, icon: "star", disabled: !ok,
        action: function () { SS.multiplayer.createRoom(p.hostPublic); }
      });
      SS.button(ctx, {
        x: 12, y: 194, w: 216, h: 46, label: "FIND A GAME", sub: ok ? "BROWSE GAMES OPEN NOW" : "SET A RELAY URL FIRST",
        accent: C.green, iconColor: C.green, icon: "next", disabled: !ok,
        action: function () { SS.go("lobby"); }
      });
      SS.button(ctx, {
        x: 12, y: 246, w: 216, h: 34, label: "JOIN WITH A CODE", sub: ok ? "FOR PRIVATE ROOMS" : "", scale: 1,
        accent: C.purple, iconColor: C.purple, icon: "lock", disabled: !ok,
        action: function () {
          SS.openTextInput({
            x: 20, y: 250, w: 200, h: 28, value: "", maxLength: 6, fallback: "",
            sanitize: false, uppercase: true, inputmode: "text",
            onSave: function (code) { SS.multiplayer.joinRoom(code); }
          });
        }
      });

      // host options
      drawText(ctx, "WHEN YOU HOST", 12, 288, 1, C.muted, { shadow: false });
      SS.button(ctx, {
        x: 12, y: 300, w: 70, h: 32, label: p.hostPublic ? "PUBLIC" : "PRIVATE", sub: "VISIBLE", scale: 1,
        bg: C.panel, border: p.hostPublic ? C.cyan : C.purple, color: p.hostPublic ? C.cyan : C.purple,
        action: function () { p.hostPublic = !p.hostPublic; SS.savePrefs(); SS.setFade(); }
      });
      SS.button(ctx, {
        x: 85, y: 300, w: 70, h: 32, label: p.kicksPerSide + " KICKS", sub: "EACH", scale: 1,
        bg: C.panel, border: C.line,
        action: function () { p.kicksPerSide = p.kicksPerSide === 5 ? 3 : 5; SS.savePrefs(); SS.setFade(); }
      });
      SS.button(ctx, {
        x: 158, y: 300, w: 70, h: 32, label: p.shotSeconds + "S", sub: "CLOCK", scale: 1,
        bg: C.panel, border: C.line,
        action: function () { p.shotSeconds = p.shotSeconds === 5 ? 10 : p.shotSeconds === 10 ? 15 : 5; SS.savePrefs(); SS.setFade(); }
      });

      SS.button(ctx, {
        x: 12, y: 342, w: 216, h: 32, label: configured ? "RELAY: " + prettyAddress() : "SET SERVER URL",
        sub: configured ? "TAP TO CHANGE" : "ENTER YOUR WSS RELAY ADDRESS",
        bg: C.panel, border: configured ? C.line : C.red,
        action: function () { openUrlEditor(344); }
      });

      drawText(ctx, "PICKS STAY HIDDEN UNTIL BOTH PICK", 120, 386, 1, C.muted, { align: "center", shadow: false });
      drawText(ctx, "SERVER KEEPS THE SHOT CLOCK", 120, 400, 1, C.goldDark, { align: "center", shadow: false });
      drawText(ctx, "NO ACCOUNT · EMOTES ONLY", 120, 412, 1, C.goldDark, { align: "center", shadow: false });
    },

    back: function () { closeConnection(true); return false; }
  };

  // ---------------- OPEN GAMES LOBBY ----------------

  function ageText(sec) {
    if (sec < 20) return "NEW";
    if (sec < 90) return Math.round(sec) + "S";
    return Math.round(sec / 60) + "M";
  }

  SS.scenes.lobby = {
    enter: function () {
      lobby.page = 0;
      if (SS.multiplayer.configured()) SS.multiplayer.browse();
      else setStatus("SET A RELAY URL ON THE ONLINE SCREEN");
    },
    exit: function () { SS.multiplayer.stopBrowse(); },

    draw: function (ctx, now) {
      SS.bg(ctx, now); ctx.globalAlpha = 0.9; PX.rect(ctx, 0, 0, W, H, "#050914"); ctx.globalAlpha = 1;
      SS.header(ctx, "OPEN GAMES", { onBack: function () { SS.multiplayer.stopBrowse(); SS.go("multiplayer"); } });

      const L = SS.multiplayer.lobby();
      SS.button(ctx, {
        x: 12, y: 40, w: 104, h: 32, label: "QUICK MATCH", color: C.gold, accent: C.gold,
        disabled: !SS.multiplayer.configured(),
        action: function () { SS.multiplayer.stopBrowse(); SS.multiplayer.quickMatch(); SS.go("multiplayer"); }
      });
      SS.button(ctx, {
        x: 124, y: 40, w: 104, h: 32, label: "REFRESH", color: C.cyan, accent: C.cyan,
        disabled: !L.browsing || L.joining,
        action: function () { SS.multiplayer.refresh(); SS.toast("REFRESHING"); }
      });

      const rows = L.rooms;
      const perPage = LOBBY_PAGE;
      const pages = Math.max(1, Math.ceil(rows.length / perPage));
      if (lobby.page >= pages) lobby.page = pages - 1;
      const view = rows.slice(lobby.page * perPage, lobby.page * perPage + perPage);

      if (!rows.length) {
        SS.panel(ctx, 12, 84, 216, 120, C.line, C.panel);
        const msg = !SS.multiplayer.configured() ? "NO RELAY SET"
          : !L.loaded ? "LOOKING" + dots(now) : "NO OPEN GAMES YET";
        drawText(ctx, msg, 120, 112, 2, C.ink, { align: "center" });
        SS.paragraph(ctx, L.loaded ? "BE THE FIRST: GO BACK AND HOST A PUBLIC GAME, OR TRY QUICK MATCH." : "ASKING THE RELAY WHO IS HOSTING...", 26, 144, 188, C.muted, 1, 11);
      }

      view.forEach(function (r, i) {
        const y = 80 + i * 50;
        const kit = SS.KITS[Math.max(0, Math.min(SS.KITS.length - 1, r.kit | 0))];
        SS.panel(ctx, 12, y, 216, 46, C.line, C.panel);
        PX.rect(ctx, 12, y, 4, 46, kit.shirt);
        SS.drawShirt(ctx, 22, y + 8, kit, r.num || 1, 1);
        drawText(ctx, r.host, 50, y + 10, 1, C.white, { shadow: false });
        drawText(ctx, r.kicks + " KICKS · " + r.shot + "S", 50, y + 24, 1, C.muted, { shadow: false });
        drawText(ctx, (r.quick ? "QUICK · " : "") + ageText(r.age), 50, y + 35, 1, C.goldDark, { shadow: false });
        SS.button(ctx, {
          x: 160, y: y + 6, w: 62, h: 34, label: "JOIN", color: C.gold, accent: C.gold, disabled: L.joining,
          action: function () { SS.multiplayer.joinFromLobby(r.room); }
        });
      });

      if (pages > 1) {
        SS.button(ctx, {
          x: 12, y: 334, w: 70, h: 26, label: "< PREV", disabled: lobby.page === 0,
          action: function () { lobby.page--; SS.setFade(); }, sound: "back"
        });
        drawText(ctx, (lobby.page + 1) + " / " + pages, 120, 343, 1, C.muted, { align: "center", shadow: false });
        SS.button(ctx, {
          x: 158, y: 334, w: 70, h: 26, label: "NEXT >", disabled: lobby.page >= pages - 1,
          action: function () { lobby.page++; SS.setFade(); }
        });
      }

      SS.panel(ctx, 12, 370, 216, 30, C.line, C.panel);
      SS.paragraph(ctx, status || "", 20, 376, 200, C.ink, 1, 11);
      drawText(ctx, "LIST UPDATES EVERY FEW SECONDS", 120, 410, 1, C.goldDark, { align: "center", shadow: false });
    },
    back: function () { SS.multiplayer.stopBrowse(); return false; }
  };
})();
