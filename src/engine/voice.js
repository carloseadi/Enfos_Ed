window.ENFOS = window.ENFOS || {};

(function () {
  // Lightweight WebRTC Mesh Voice Chat using the existing game WebSocket for signaling!
  // Zero external server cost. Note: Browsers require HTTPS or localhost for getUserMedia().
  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  class VoiceChat {
    constructor(net) {
      this.net = net;
      this.enabled = false;
      this.muted = false;
      this.speaking = false;
      this.localStream = null;
      this.peers = new Map(); // playerId -> { pc, audioEl, mutedLocal }
      this.peerStates = new Map(); // playerId -> { active, muted, speaking }
      this.audioCtx = null;
      this.analyser = null;
      this.vadTimer = null;
      this.onUpdate = null;
      this.onNotice = null;
    }

    notify() {
      if (this.onUpdate) this.onUpdate();
    }

    broadcastState() {
      if (!this.net || !this.net.connected) return;
      this.net.send({
        type: "voice_state",
        active: this.enabled,
        muted: this.muted,
        speaking: this.enabled && !this.muted && this.speaking,
      });
    }

    async enable() {
      if (this.enabled) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (this.onNotice) {
          this.onNotice(
            "Microfone indisponível neste endereço. Use localhost ou HTTPS (ex.: nuvem com SSL).",
            true
          );
        }
        return false;
      }
      if (!window.RTCPeerConnection) {
        if (this.onNotice) this.onNotice("Seu navegador não suporta WebRTC para áudio.", true);
        return false;
      }
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (err) {
        if (this.onNotice) {
          this.onNotice(`Permissão de microfone negada ou sem dispositivo (${err.name}).`, true);
        }
        return false;
      }

      this.enabled = true;
      this.muted = false;
      this.startVad();
      // Attach local audio track to existing peers or initiate new connections
      for (const p of this.peers.values()) {
        for (const tr of this.localStream.getAudioTracks()) {
          const already = p.pc.getSenders().some((s) => s.track && s.track.kind === "audio");
          if (!already) p.pc.addTrack(tr, this.localStream);
        }
      }
      if (this.net.room && this.net.room.players) {
        this.syncPeers(this.net.room.players, true);
      }
      this.broadcastState();
      if (this.onNotice) this.onNotice("Microfone ativo! Use [M] para mutar/desmutar.", false);
      this.notify();
      return true;
    }

    disable() {
      this.stopVad();
      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => t.stop());
        this.localStream = null;
      }
      this.enabled = false;
      this.muted = false;
      this.speaking = false;
      for (const pid of [...this.peers.keys()]) this.removePeer(pid);
      this.broadcastState();
      this.notify();
    }

    async toggleMic() {
      if (!this.enabled) return this.enable();
      this.muted = !this.muted;
      if (this.localStream) {
        this.localStream.getAudioTracks().forEach((t) => { t.enabled = !this.muted; });
      }
      if (this.muted) this.speaking = false;
      this.broadcastState();
      this.notify();
      return !this.muted;
    }

    toggleMutePeer(playerId) {
      const entry = this.peers.get(playerId);
      if (!entry) return;
      entry.mutedLocal = !entry.mutedLocal;
      if (entry.audioEl) entry.audioEl.muted = entry.mutedLocal;
      this.notify();
    }

    isPeerMuted(playerId) {
      const entry = this.peers.get(playerId);
      return !!(entry && entry.mutedLocal);
    }

    startVad() {
      this.stopVad();
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC || !this.localStream) return;
        this.audioCtx = new AC();
        const src = this.audioCtx.createMediaStreamSource(this.localStream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 256;
        src.connect(this.analyser);
        const buf = new Uint8Array(this.analyser.frequencyBinCount);
        this.vadTimer = setInterval(() => {
          if (!this.enabled || this.muted || !this.analyser) return;
          this.analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / buf.length);
          const nowSpeaking = rms > 0.045;
          if (nowSpeaking !== this.speaking) {
            this.speaking = nowSpeaking;
            this.broadcastState();
            this.notify();
          }
        }, 120);
      } catch (_) {}
    }

    stopVad() {
      if (this.vadTimer) { clearInterval(this.vadTimer); this.vadTimer = null; }
      if (this.audioCtx) {
        try { this.audioCtx.close(); } catch (_) {}
        this.audioCtx = null;
      }
      this.analyser = null;
    }

    ensurePeer(playerId) {
      let entry = this.peers.get(playerId);
      if (entry) return entry;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      entry = { pc, audioEl, mutedLocal: false };
      this.peers.set(playerId, entry);

      if (this.localStream) {
        for (const tr of this.localStream.getAudioTracks()) {
          pc.addTrack(tr, this.localStream);
        }
      }
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this.net.send({ type: "rtc_signal", to: playerId, data: { kind: "ice", candidate: ev.candidate } });
        }
      };
      pc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          audioEl.srcObject = ev.streams[0];
          audioEl.play().catch(() => {});
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          this.removePeer(playerId);
        }
      };
      return entry;
    }

    removePeer(playerId) {
      const entry = this.peers.get(playerId);
      if (!entry) return;
      try { entry.pc.close(); } catch (_) {}
      try { entry.audioEl.srcObject = null; } catch (_) {}
      this.peers.delete(playerId);
    }

    async syncPeers(players, forceOffer = false) {
      const myId = this.net.playerId;
      if (!myId) return;
      const alive = new Set(players.map((p) => p.id));
      for (const pid of [...this.peers.keys()]) {
        if (!alive.has(pid)) {
          this.removePeer(pid);
          this.peerStates.delete(pid);
        }
      }
      if (!this.enabled && !forceOffer) return;
      for (const p of players) {
        if (p.id === myId) continue;
        const entry = this.ensurePeer(p.id);
        // Deterministic offerer rule (prevents WebRTC glare!)
        if ((forceOffer || myId > p.id) && entry.pc.signalingState === "stable" && !entry.offered) {
          entry.offered = true;
          try {
            const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
            await entry.pc.setLocalDescription(offer);
            this.net.send({ type: "rtc_signal", to: p.id, data: { kind: "offer", sdp: entry.pc.localDescription } });
          } catch (_) {
            entry.offered = false;
          }
        }
      }
    }

    async handleSignal(fromId, data) {
      if (!fromId || !data) return;
      const entry = this.ensurePeer(fromId);
      try {
        if (data.kind === "offer" && data.sdp) {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          const ans = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(ans);
          this.net.send({ type: "rtc_signal", to: fromId, data: { kind: "answer", sdp: entry.pc.localDescription } });
        } else if (data.kind === "answer" && data.sdp) {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        } else if (data.kind === "ice" && data.candidate) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
      } catch (_) {}
    }

    handleRemoteState(msg) {
      if (!msg || !msg.playerId) return;
      this.peerStates.set(msg.playerId, {
        active: !!msg.active,
        muted: !!msg.muted,
        speaking: !!msg.speaking,
      });
      this.notify();
    }

    getPeerState(playerId) {
      if (playerId === this.net.playerId) {
        return { active: this.enabled, muted: this.muted, speaking: this.speaking };
      }
      return this.peerStates.get(playerId) || { active: false, muted: false, speaking: false };
    }

    destroy() {
      this.disable();
      this.peerStates.clear();
    }
  }

  window.ENFOS.VoiceChat = VoiceChat;
})();
