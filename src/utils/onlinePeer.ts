import Peer, { DataConnection } from 'peerjs';
import { OnlinePacket, OnlineRole, OnlineStatus } from '../types/game';

const ROOM_PREFIX = 'pongo-arena-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `PONGO-${code}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('PONGO-')) return cleaned;
  return `PONGO-${cleaned.replace(/^PONGO/, '')}`;
}

function toPeerId(roomCode: string): string {
  return `${ROOM_PREFIX}${normalizeRoomCode(roomCode).toLowerCase()}`;
}

export interface OnlineSessionCallbacks {
  onStatusChange: (status: OnlineStatus, message?: string) => void;
  onPacket: (packet: OnlinePacket) => void;
  onLatencyUpdate?: (ms: number) => void;
}

export class OnlinePeerSession {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private role: OnlineRole = 'HOST';
  private roomCode = '';
  private callbacks: OnlineSessionCallbacks;
  private connectTimeoutId: number | null = null;
  private pingIntervalId: number | null = null;

  constructor(callbacks: OnlineSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public getRole(): OnlineRole {
    return this.role;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  private createPeerInstance(peerId?: string): Peer {
    const config = {
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
      debug: 0,
    };
    return peerId ? new Peer(peerId, config) : new Peer(config);
  }

  public createRoom(preferredCode?: string): string {
    this.destroy();
    this.role = 'HOST';
    this.roomCode = preferredCode ? normalizeRoomCode(preferredCode) : generateRoomCode();
    this.callbacks.onStatusChange('CONNECTING', 'Abrindo sala na rede P2P...');

    const peerId = toPeerId(this.roomCode);
    const peer = this.createPeerInstance(peerId);
    this.peer = peer;

    peer.on('open', () => {
      this.callbacks.onStatusChange(
        'WAITING_OPPONENT',
        'Sala pronta. Compartilhe o código com seu oponente.'
      );
    });

    peer.on('connection', (conn) => {
      if (this.conn && this.conn.open) {
        conn.close();
        return;
      }
      this.attachConnection(conn);
    });

    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        // Retry with a fresh random code automatically
        this.createRoom(generateRoomCode());
        return;
      }
      this.callbacks.onStatusChange(
        'ERROR',
        'Não foi possível conectar ao serviço P2P. Tente novamente.'
      );
    });

    return this.roomCode;
  }

  public joinRoom(rawCode: string): void {
    const normalized = normalizeRoomCode(rawCode);
    if (!normalized || normalized.length < 7) {
      this.callbacks.onStatusChange('ERROR', 'Digite um código de sala válido (ex.: PONGO-4829).');
      return;
    }

    this.destroy();
    this.role = 'GUEST';
    this.roomCode = normalized;
    this.callbacks.onStatusChange('CONNECTING', `Conectando à sala ${normalized}...`);

    const peer = this.createPeerInstance();
    this.peer = peer;

    this.connectTimeoutId = window.setTimeout(() => {
      if (!this.isConnected()) {
        this.callbacks.onStatusChange(
          'ERROR',
          `Sala ${normalized} não encontrada ou tempo limite excedido.`
        );
        this.cleanupPeerOnly();
      }
    }, 12000);

    peer.on('open', () => {
      const targetId = toPeerId(normalized);
      const conn = peer.connect(targetId, {
        reliable: true,
        serialization: 'json',
      });
      this.attachConnection(conn);
    });

    peer.on('error', (err) => {
      this.clearConnectTimeout();
      if (err.type === 'peer-unavailable') {
        this.callbacks.onStatusChange(
          'ERROR',
          `Nenhuma sala ativa encontrada com o código ${normalized}.`
        );
      } else {
        this.callbacks.onStatusChange(
          'ERROR',
          'Falha na conexão P2P. Verifique o código ou a rede.'
        );
      }
    });
  }

  private attachConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      this.clearConnectTimeout();
      this.callbacks.onStatusChange('CONNECTED', 'Conectado! Partida pronta.');

      if (this.pingIntervalId !== null) {
        window.clearInterval(this.pingIntervalId);
      }
      this.pingIntervalId = window.setInterval(() => {
        if (this.isConnected()) {
          this.send({ type: 'PING', ts: Date.now() });
        }
      }, 2500);
    });

    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const packet = raw as OnlinePacket;
      if (packet.type === 'PING') {
        this.send({ type: 'PONG', ts: packet.ts });
        return;
      }
      if (packet.type === 'PONG') {
        const rtt = Math.max(1, Date.now() - packet.ts);
        this.callbacks.onLatencyUpdate?.(rtt);
        return;
      }
      this.callbacks.onPacket(packet);
    });

    conn.on('close', () => {
      this.clearTimers();
      this.callbacks.onStatusChange('DISCONNECTED', 'O oponente saiu da sala.');
    });

    conn.on('error', () => {
      this.clearTimers();
      this.callbacks.onStatusChange('ERROR', 'Conexão interrompida na sala.');
    });
  }

  public send(packet: OnlinePacket): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(packet);
      } catch {
        // Ignore transient send errors
      }
    }
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutId !== null) {
      window.clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
  }

  private clearTimers(): void {
    this.clearConnectTimeout();
    if (this.pingIntervalId !== null) {
      window.clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
  }

  private cleanupPeerOnly(): void {
    this.clearTimers();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }

  public destroy(): void {
    this.cleanupPeerOnly();
  }
}
