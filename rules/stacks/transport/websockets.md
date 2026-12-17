---
title: WebSockets (Gateways)
scope: stack
category: transport
detect: ["@nestjs/websockets"]
---

# WebSockets (Gateways)

Sockets are long-lived and stateful. A socket authenticated by mistake stays open for hours. Broadcasts silently miss users connected to another instance. Trusting payload fields lets one client act as another.

## Rules

- **MUST** `websockets/auth-on-connect` — Authenticate during the handshake, in `handleConnection` or a Socket.IO middleware, and disconnect unauthenticated sockets right away. Guards run only on `@SubscribeMessage` handlers, not on connection.
- **MUST** `websockets/server-side-identity` — Take the user and tenant from the authenticated socket (`client.data.user`), never from IDs the client sends in message payloads.
- **MUST** `websockets/multi-instance-adapter` — When more than one instance runs, use a pub/sub adapter (for example `@socket.io/redis-adapter`) so broadcasts and rooms reach clients on every instance.
- **SHOULD** `websockets/ws-exceptions` — Throw `WsException` in gateways and handle errors with a WS exception filter. `HttpException` doesn't map to anything meaningful here.
- **SHOULD** `websockets/validate-payloads` — Validate message payloads with the project's validation pipe, configured to throw `WsException` (`exceptionFactory`).
- **SHOULD** `websockets/rooms` — Scope broadcasts with rooms per user or tenant (`client.join(\`tenant:${tenantId}\`)`). Don't filter on the client side.
- **CONSIDER** `websockets/rate-limit` — When clients can send high-frequency messages (chat, cursors), rate-limit per socket.

## When to Deviate

- A public read-only broadcast feed (a live scoreboard) → authentication can be optional, but keep `websockets/server-side-identity` for any write.
- A single instance that can't be scaled out (an embedded device or desktop app) → no adapter is needed.

## Example

```typescript
@WebSocketGateway({ cors: { origin: allowedOrigins } })
export class ChatGateway implements OnGatewayConnection {
  constructor(private readonly auth: AuthService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      const user = await this.auth.verifyAccessToken(token);
      client.data.user = user;
      await client.join(`tenant:${user.tenantId}`);
    } catch {
      client.disconnect(true); // reject before any message is handled
    }
  }

  @UsePipes(new ValidationPipe({ exceptionFactory: (e) => new WsException(e) }))
  @SubscribeMessage('message:send')
  send(@ConnectedSocket() client: Socket, @MessageBody() dto: SendMessageDto): void {
    const user = client.data.user as Principal; // never dto.userId
    client.to(`tenant:${user.tenantId}`).emit('message:new', { ...dto, from: user.id });
  }
}
```

```typescript
// main.ts: Redis adapter for multi-instance (see the Socket.IO adapter docs for your version)
app.useWebSocketAdapter(new RedisIoAdapter(app));
```

## See Also

- `core/auth.md`: token verification
- `core/validation.md`
- `core/multi-tenancy.md`: tenant rooms
