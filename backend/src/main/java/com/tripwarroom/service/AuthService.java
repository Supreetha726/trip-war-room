package com.tripwarroom.service;

import com.tripwarroom.model.Models.User;
import org.springframework.stereotype.Service;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
public class AuthService {
 private final Store store;
 public AuthService(Store store) { this.store=store; }
 public Map<String,Object> register(String name,String email,String password) {
  if(name==null||name.isBlank()||email==null||!email.contains("@")||password==null||password.length()<6)
   throw new IllegalArgumentException("Enter a name, valid email and password of at least 6 characters.");
  if(store.users.values().stream().anyMatch(u->u.email().equalsIgnoreCase(email))) throw new IllegalArgumentException("Email is already registered.");
  String id="u_"+UUID.randomUUID().toString().substring(0,8);
  User u=new User(id,name,email.toLowerCase(),hash(password),"Leader"); store.users.put(id,u);
  return response(u);
 }
 public Map<String,Object> login(String email,String password) {
  User u=store.users.values().stream().filter(x->x.email().equalsIgnoreCase(email)).findFirst().orElseThrow(()->new IllegalArgumentException("Invalid email or password."));
  if(!u.password().equals(hash(password))) throw new IllegalArgumentException("Invalid email or password.");
  return response(u);
 }
 private Map<String,Object> response(User u) { return Map.of("token", Base64.getUrlEncoder().withoutPadding().encodeToString((u.id()+":"+u.role()).getBytes(StandardCharsets.UTF_8)), "user",Map.of("id",u.id(),"name",u.name(),"email",u.email(),"role",u.role())); }
 public User current(String auth) {
  if(auth==null||!auth.startsWith("Bearer ")) throw new IllegalArgumentException("Authentication required.");
  try {
   String decoded=new String(Base64.getUrlDecoder().decode(auth.substring(7)),StandardCharsets.UTF_8);
   String id=decoded.split(":")[0]; User u=store.users.get(id); if(u==null) throw new Exception(); return u;
  } catch(Exception e) { throw new IllegalArgumentException("Invalid session token."); }
 }
 private String hash(String s) {
  try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))); }
  catch(Exception e){throw new IllegalStateException(e);}
 }
}
