package com.tripwarroom.controller;

import com.tripwarroom.model.Models.*;
import com.tripwarroom.service.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;

@RestController
public class ApiController {
 private final Store store; private final AuthService auth; private final RoomSocketHandler sockets;
 public ApiController(Store s,AuthService a,RoomSocketHandler w){store=s;auth=a;sockets=w;}

 @PostMapping("/api/auth/register") public Map<String,Object> register(@RequestBody Map<String,String> b){return auth.register(b.get("name"),b.get("email"),b.get("password"));}
 @PostMapping("/api/auth/login") public Map<String,Object> login(@RequestBody Map<String,String> b){return auth.login(b.get("email"),b.get("password"));}

 @GetMapping("/api/destinations/{destination}/venues")
 public Map<String,Object> venues(@PathVariable String destination){
  String d=destination.replace("-"," ");
  List<Venue> list=store.venues.values().stream().filter(v->v.destination().equalsIgnoreCase(d)).toList();
  return Map.of("destination",d,"venues",list);
 }
 @PostMapping("/api/trips") public Map<String,Object> createTrip(@RequestHeader("Authorization") String h,@RequestBody Map<String,Object> b){
  User u=auth.current(h); Trip t=new Trip(); t.id="tr_"+UUID.randomUUID().toString().substring(0,8); t.leaderUserId=u.id();
  t.destination=Objects.toString(b.getOrDefault("destination","Lisbon, Portugal")); t.startDate=Objects.toString(b.getOrDefault("startDate",LocalDate.now().plusDays(30).toString()));
  t.endDate=Objects.toString(b.getOrDefault("endDate",LocalDate.now().plusDays(34).toString())); t.totalBudget=((Number)b.getOrDefault("totalBudget",1200)).doubleValue();
  t.maxParticipants=((Number)b.getOrDefault("maxParticipants",8)).intValue(); t.status="drafting"; t.inviteCode=UUID.randomUUID().toString().substring(0,6).toUpperCase();
  t.participants.add(u.id()); store.trips.put(t.id,t); store.items.put(t.id,new LinkedHashMap<>()); store.chats.put(t.id,new ArrayList<>()); store.votes.put(t.id,new LinkedHashMap<>());
  return tripView(t);
 }
 @GetMapping("/api/trips") public List<Map<String,Object>> trips(@RequestHeader("Authorization") String h){
  User u=auth.current(h); return store.trips.values().stream().filter(t->t.participants.contains(u.id())).map(this::tripView).toList();
 }
 @GetMapping("/api/trips/{id}") public Map<String,Object> getTrip(@RequestHeader("Authorization") String h,@PathVariable String id){
  User u=auth.current(h); Trip t=requireTrip(id); if(!t.participants.contains(u.id())) throw new IllegalArgumentException("You are not a member of this room.");
  return Map.of("trip",tripView(t),"items",itemViews(id),"chat",store.chats.get(id),"venues",store.venues.values());
 }
 @PostMapping("/api/trips/join") public Map<String,Object> join(@RequestHeader("Authorization") String h,@RequestBody Map<String,String> b){
  User u=auth.current(h); Trip t=store.trips.values().stream().filter(x->x.inviteCode.equalsIgnoreCase(b.get("inviteCode"))).findFirst().orElseThrow(()->new IllegalArgumentException("Invite code not found."));
  if(t.participants.size()>=t.maxParticipants) throw new IllegalArgumentException("Trip room is full."); t.participants.add(u.id()); sockets.broadcast(t.id,event("trip.presence.update",Map.of("participantId",u.id(),"action","joined","participantCount",t.participants.size())));
  return tripView(t);
 }
 @PostMapping("/api/trips/{id}/items") public Map<String,Object> pin(@RequestHeader("Authorization") String h,@PathVariable String id,@RequestBody Map<String,Object> b){
  User u=auth.current(h); requireRole(id,u,"Planner","Leader","Admin"); Trip t=requireTrip(id);
  String venueId=Objects.toString(b.get("venueId")); if(!store.venues.containsKey(venueId)) throw new IllegalArgumentException("Unknown venue.");
  Item item=new Item(); item.id="it_"+UUID.randomUUID().toString().substring(0,8); item.venueId=venueId; item.pinnedByUserId=u.id();
  item.dayIndex=((Number)b.getOrDefault("dayIndex",0)).intValue(); item.startTime=Objects.toString(b.getOrDefault("startTime","10:00")); item.endTime=Objects.toString(b.getOrDefault("endTime","11:00"));
  store.items.get(id).put(item.id,item); sockets.broadcast(id,event("trip.board.update",itemView(item))); detectConflicts(id); return itemView(item);
 }
 @PatchMapping("/api/trips/{id}/items/{itemId}/move") public Map<String,Object> move(@RequestHeader("Authorization") String h,@PathVariable String id,@PathVariable String itemId,@RequestBody Map<String,Object> b){
  User u=auth.current(h); requireRole(id,u,"Planner","Leader","Admin"); Item item=requireItem(id,itemId);
  int expected=((Number)b.getOrDefault("expectedVersion",item.positionVersion)).intValue();
  if(expected!=item.positionVersion) throw new IllegalStateException("VERSION_CONFLICT: Current item version is "+item.positionVersion);
  if(item.lifecycleStage.equals("locked")&&!isLeader(id,u)) throw new IllegalArgumentException("Locked items can only be moved by the Trip Leader.");
  item.dayIndex=((Number)b.getOrDefault("dayIndex",item.dayIndex)).intValue(); item.startTime=Objects.toString(b.getOrDefault("startTime",item.startTime)); item.endTime=Objects.toString(b.getOrDefault("endTime",item.endTime)); item.positionVersion++;
  sockets.broadcast(id,event("trip.board.update",itemView(item))); detectConflicts(id); return itemView(item);
 }
 @PostMapping("/api/trips/{id}/items/{itemId}/lock") public Map<String,Object> lock(@RequestHeader("Authorization") String h,@PathVariable String id,@PathVariable String itemId){
  User u=auth.current(h); requireRole(id,u,"Leader","Admin"); Item item=requireItem(id,itemId); item.lifecycleStage="locked"; item.positionVersion++;
  sockets.broadcast(id,event("trip.board.update",itemView(item))); return itemView(item);
 }
 @PostMapping("/api/trips/{id}/chat") public ChatMessage chat(@RequestHeader("Authorization") String h,@PathVariable String id,@RequestBody Map<String,String> b){
  User u=auth.current(h); requireMember(id,u); String body=Objects.toString(b.get("body"),"").trim(); if(body.isEmpty()||body.length()>1000) throw new IllegalArgumentException("Message must contain 1–1000 characters.");
  ChatMessage m=new ChatMessage("msg_"+UUID.randomUUID().toString().substring(0,8),u.id(),u.name(),body,Instant.now()); store.chats.get(id).add(m); sockets.broadcast(id,event("trip.chat.message",m)); return m;
 }
 @PostMapping("/api/trips/{id}/ai/ask") public Map<String,Object> ask(@RequestHeader("Authorization") String h,@PathVariable String id,@RequestBody Map<String,Object> b){
  User u=auth.current(h); requireMember(id,u); Trip trip=requireTrip(id); double budget=((Number)b.getOrDefault("budgetCeiling",150)).doubleValue();
  List<String> tags=(List<String>)b.getOrDefault("dietaryTags",List.of()); String time=Objects.toString(b.getOrDefault("time","19:00"));
  String anchorId = Objects.toString(b.getOrDefault("anchorVenueId", ""), "");; Venue anchor=store.venues.get(anchorId);
  List<Venue> candidates=store.venues.values().stream().filter(v->v.destination().equalsIgnoreCase(trip.destination))
   .filter(v->v.pricePerPerson()<=budget).filter(v->v.dietaryTags().containsAll(tags))
   .filter(v->time.compareTo(v.open())>=0&&time.compareTo(v.close())<=0)
   .filter(v->anchor==null||distance(v.lat(),v.lng(),anchor.lat(),anchor.lng())<=2.0).sorted(Comparator.comparingDouble((Venue v)->anchor==null?0:distance(v.lat(),v.lng(),anchor.lat(),anchor.lng())).thenComparing(Comparator.comparingDouble(Venue::rating).reversed())).toList();
  String answer=candidates.isEmpty()?"I couldn't find a venue in the local dataset that satisfies every active constraint. Try a higher budget, different time, or fewer dietary constraints.":"Based on the authored venue dataset, "+candidates.get(0).name()+" is a match at "+candidates.get(0).pricePerPerson()+" per person. "+candidates.get(0).description();
  Map<String,Object> result=Map.of("answer",answer,"suggestedVenueId",candidates.isEmpty()?"":candidates.get(0).id(),"sourceEvents",candidates.stream().limit(3).map(Venue::id).toList(),"candidates",candidates.stream().limit(5).toList(),"generatedAt",Instant.now().toString());
  sockets.broadcast(id,event("trip.ai.suggestion",result)); return result;
 }
 @PostMapping("/api/trips/{id}/budget/split") public Map<String,Object> split(@RequestHeader("Authorization") String h,@PathVariable String id,@RequestBody Map<String,Object> b){
  User u=auth.current(h); requireMember(id,u); double amount=((Number)b.getOrDefault("amount",0)).doubleValue(); if(amount<0) throw new IllegalArgumentException("Amount cannot be negative.");
  String mode=Objects.toString(b.getOrDefault("mode","EVEN")); Map<String,Double> weights=(Map<String,Double>)b.getOrDefault("weights",Map.of());
  List<String> people=new ArrayList<>(requireTrip(id).participants); Map<String,Double> result=new LinkedHashMap<>();
  if(mode.equalsIgnoreCase("WEIGHTED")){double total=people.stream().mapToDouble(p->weights.getOrDefault(p,1.0)).sum(); if(total<=0) throw new IllegalArgumentException("Weights must add up to more than zero."); for(String p:people) result.put(p,round(amount*weights.getOrDefault(p,1.0)/total));}
  else {double each=Math.floor(amount*100/Math.max(1,people.size()))/100; double remainder=round(amount-each*people.size()); for(int i=0;i<people.size();i++) result.put(people.get(i),round(each+(i==0?remainder:0)));}
  return Map.of("amount",amount,"mode",mode,"splits",result,"total",round(result.values().stream().mapToDouble(Double::doubleValue).sum()));
 }
 @PostMapping("/api/trips/{id}/votes") public Vote openVote(@RequestHeader("Authorization") String h,@PathVariable String id,@RequestBody Map<String,Object> b){
  User u=auth.current(h); requireRole(id,u,"Leader","Admin"); Vote v=new Vote(); v.id="vote_"+UUID.randomUUID().toString().substring(0,8); v.itemId=Objects.toString(b.get("itemId")); v.candidateVenueIds=(List<String>)b.getOrDefault("candidateVenueIds",List.of()); store.votes.get(id).put(v.id,v); sockets.broadcast(id,event("trip.vote.open",Map.of("voteId",v.id,"itemId",v.itemId,"candidateVenueIds",v.candidateVenueIds))); return v;
 }
 @PostMapping("/api/trips/{id}/votes/{voteId}/cast") public Vote cast(@RequestHeader("Authorization") String h,@PathVariable String id,@PathVariable String voteId,@RequestBody Map<String,String> b){
  User u=auth.current(h); requireMember(id,u); Vote v=Optional.ofNullable(store.votes.get(id).get(voteId)).orElseThrow(()->new IllegalArgumentException("Vote not found."));
  String choice=b.get("venueId"); if(!v.candidateVenueIds.contains(choice)) throw new IllegalArgumentException("Choose one of the candidate venues."); v.votes.put(u.id(),choice);
  if(v.votes.size()>=requireTrip(id).participants.size()){Map.Entry<String,Long> win=v.votes.values().stream().collect(Collectors.groupingBy(x->x,Collectors.counting())).entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow(); v.status="resolved"; sockets.broadcast(id,event("trip.vote.resolved",Map.of("itemId",v.itemId,"winningVenueId",win.getKey())));}
  else sockets.broadcast(id,event("trip.vote.cast",Map.of("itemId",v.itemId,"userId",u.id(),"choiceVenueId",choice)));
  return v;
 }
 @GetMapping("/api/trips/{id}/dashboard") public Map<String,Object> dashboard(@RequestHeader("Authorization") String h,@PathVariable String id){User u=auth.current(h);requireMember(id,u);return Map.of("trip",tripView(requireTrip(id)),"items",itemViews(id),"participantCount",requireTrip(id).participants.size(),"chatCount",store.chats.get(id).size(),"conflicts",conflicts(id));}

 private Map<String,Object> tripView(Trip t){return Map.of("id",t.id,"destination",t.destination,"startDate",t.startDate,"endDate",t.endDate,"totalBudget",t.totalBudget,"status",t.status,"inviteCode",t.inviteCode,"leaderUserId",t.leaderUserId,"participants",t.participants,"maxParticipants",t.maxParticipants);}
 private List<Map<String,Object>> itemViews(String id){return store.items.get(id).values().stream().map(this::itemView).toList();}
 private Map<String,Object> itemView(Item i){Venue v=store.venues.get(i.venueId);return Map.of("id",i.id,"venueId",i.venueId,"venue",v,"dayIndex",i.dayIndex,"startTime",i.startTime,"endTime",i.endTime,"lifecycleStage",i.lifecycleStage,"positionVersion",i.positionVersion,"pinnedByUserId",i.pinnedByUserId);}
 private Trip requireTrip(String id){return Optional.ofNullable(store.trips.get(id)).orElseThrow(()->new IllegalArgumentException("Trip room not found."));}
 private Item requireItem(String id,String item){return Optional.ofNullable(store.items.getOrDefault(id,Map.of()).get(item)).orElseThrow(()->new IllegalArgumentException("Itinerary item not found."));}
 private void requireMember(String id,User u){if(!requireTrip(id).participants.contains(u.id()))throw new IllegalArgumentException("You are not a member of this room.");}
 private void requireRole(String id,User u,String... roles){requireMember(id,u);if(!Arrays.asList(roles).contains(u.role()))throw new IllegalArgumentException("Your role is not allowed to perform this action.");}
 private boolean isLeader(String id,User u){return requireTrip(id).leaderUserId.equals(u.id());}
 private double round(double n){return Math.round(n*100.0)/100.0;}
 private String event(String name,Object payload){try{return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(Map.of("event",name,"payload",payload,"ts",System.currentTimeMillis()));}catch(Exception e){return "{}";}}
 private double distance(double a,double b,double c,double d){double r=6371, dLat=Math.toRadians(c-a),dLon=Math.toRadians(d-b);double x=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(Math.toRadians(a))*Math.cos(Math.toRadians(c))*Math.sin(dLon/2)*Math.sin(dLon/2);return 2*r*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
 private List<Map<String,Object>> conflicts(String id){
  List<Item> items=new ArrayList<>(store.items.get(id).values());List<Map<String,Object>> out=new ArrayList<>();
  for(int i=0;i<items.size();i++)for(int j=i+1;j<items.size();j++){Item a=items.get(i),b=items.get(j);if(a.dayIndex==b.dayIndex&&a.startTime.compareTo(b.endTime)<0&&b.startTime.compareTo(a.endTime)<0)out.add(Map.of("type","overlap","itemIds",List.of(a.id,b.id),"details","Two activities overlap on the same day."));}
  return out;
 }
 private void detectConflicts(String id){List<Map<String,Object>> c=conflicts(id);if(!c.isEmpty())sockets.broadcast(id,event("trip.board.conflict",c));}
 @ExceptionHandler({IllegalArgumentException.class,IllegalStateException.class})
 public ResponseEntity<Map<String,String>> handle(Exception e){return ResponseEntity.badRequest().body(Map.of("error",e.getMessage()));}
}
