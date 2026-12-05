package com.tripwarroom.model;

import java.time.Instant;
import java.util.*;

public final class Models {
 private Models() {}
 public record User(String id, String name, String email, String password, String role) {}
 public record Venue(String id, String destination, String name, String category, double pricePerPerson,
   List<String> dietaryTags, String open, String close, double lat, double lng, double rating, String description) {}
 public static class Trip {
  public String id, leaderUserId, destination, startDate, endDate, status, inviteCode;
  public double totalBudget; public int maxParticipants;
  public Set<String> participants = new LinkedHashSet<>();
  public Trip() {}
 }
 public static class Item {
  public String id, venueId, pinnedByUserId, startTime, endTime, lifecycleStage="drafting";
  public int dayIndex, positionVersion=1;
  public Item() {}
 }
 public record ChatMessage(String id, String userId, String name, String body, Instant createdAt) {}
 public static class Vote {
  public String id, itemId; public List<String> candidateVenueIds = new ArrayList<>();
  public Map<String,String> votes = new LinkedHashMap<>(); public String status="open";
 }
 public record ApiError(String error) {}
}
