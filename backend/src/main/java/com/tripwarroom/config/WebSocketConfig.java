package com.tripwarroom.config;
import com.tripwarroom.service.RoomSocketHandler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.HandlerMapping;
import org.springframework.web.reactive.handler.SimpleUrlHandlerMapping;
import org.springframework.web.reactive.socket.server.support.WebSocketHandlerAdapter;
import org.springframework.context.annotation.Bean;
import java.util.Map;
@Configuration
public class WebSocketConfig {
 @Bean public HandlerMapping webSocketMapping(RoomSocketHandler handler) {
  SimpleUrlHandlerMapping mapping=new SimpleUrlHandlerMapping(); mapping.setUrlMap(Map.of("/ws",handler)); mapping.setOrder(-1); return mapping;
 }
 @Bean public WebSocketHandlerAdapter handlerAdapter(){return new WebSocketHandlerAdapter();}
}
