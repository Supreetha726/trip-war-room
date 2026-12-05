package com.tripwarroom.service;

import com.tripwarroom.model.Models.*;
import org.springframework.stereotype.Component;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class Store {
 public final Map<String,User> users = new ConcurrentHashMap<>();
 public final Map<String,Trip> trips = new ConcurrentHashMap<>();
 public final Map<String,Map<String,Item>> items = new ConcurrentHashMap<>();
 public final Map<String,List<ChatMessage>> chats = new ConcurrentHashMap<>();
 public final Map<String,Map<String,Vote>> votes = new ConcurrentHashMap<>();
 public final Map<String,Venue> venues = new ConcurrentHashMap<>();
 public Store() {
  seed("Lisbon, Portugal","v_001","Taberna Verde","dinner",22,List.of("vegetarian","vegan"),"11:00","22:00",38.7139,-9.1394,4.6,"Neighborhood bistro with vegetarian plates and local dishes.");
  seed("Lisbon, Portugal","v_002","Alfama Kitchen","dinner",18,List.of("vegetarian","halal"),"12:00","21:00",38.7110,-9.1300,4.4,"Casual dining in the Alfama district.");
  seed("Lisbon, Portugal","v_003","Riverside Seafood","dinner",34,List.of("gluten-free"),"18:00","23:00",38.7070,-9.1450,4.7,"Seafood restaurant beside the river.");
  seed("Lisbon, Portugal","v_004","Lisbon History Walk","activity",12,List.of("vegetarian","vegan","halal","gluten-free"),"09:00","17:00",38.7150,-9.1400,4.8,"Guided historic walking tour.");
  seed("Lisbon, Portugal","v_005","Late Night Viewpoint","activity",0,List.of("vegetarian","vegan","halal","gluten-free"),"20:00","23:30",38.7160,-9.1300,4.5,"Outdoor viewpoint with city panorama.");
  seed("Lisbon, Portugal","v_006","Central Guest House","lodging",48,List.of("vegetarian","vegan","halal","gluten-free"),"00:00","23:59",38.7140,-9.1380,4.3,"Simple central accommodation.");
 }
 private void seed(String d,String id,String n,String c,double p,List<String> tags,String o,String cl,double lat,double lng,double r,String desc) {
  venues.put(id,new Venue(id,d,n,c,p,tags,o,cl,lat,lng,r,desc));
 }
}
