package com.tripwarroom.service;

import org.springframework.stereotype.Component;
import org.springframework.web.reactive.socket.*;
import reactor.core.publisher.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RoomSocketHandler implements WebSocketHandler {
 private final ConcurrentHashMap<String, Sinks.Many<String>> rooms = new ConcurrentHashMap<>();
 @Override public reactor.core.publisher.Mono<Void> handle(WebSocketSession session) {
  String tripId=session.getHandshakeInfo().getUri().getQuery();
  if(tripId==null||!tripId.startsWith("tripId=")) tripId="lobby"; else tripId=tripId.substring(7);
  final String room=tripId;
  Sinks.Many<String> sink=rooms.computeIfAbsent(room,k->Sinks.many().multicast().onBackpressureBuffer());
  Flux<WebSocketMessage> outbound=sink.asFlux().map(session::textMessage);
  Mono<Void> inbound=session.receive().map(WebSocketMessage::getPayloadAsText)
    .doOnNext(msg->sink.tryEmitNext(msg)).then();
  return session.send(outbound).and(inbound);
 }
 public void broadcast(String tripId,String message) {
  rooms.computeIfAbsent(tripId,k->Sinks.many().multicast().onBackpressureBuffer()).tryEmitNext(message);
 }
}
