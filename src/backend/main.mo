import Array "mo:core/Array";
import Text "mo:core/Text";
import List "mo:core/List";
import Order "mo:core/Order";
import Runtime "mo:core/Runtime";

actor {
  type HighScore = {
    playerName : Text;
    score : Nat; // seconds survived
  };

  module HighScore {
    public func compare(highScore1 : HighScore, highScore2 : HighScore) : Order.Order {
      Nat.compare(highScore2.score, highScore1.score);
    };
  };

  var highScores = List.empty<HighScore>();

  public shared ({ caller }) func submitScore(playerName : Text, score : Nat) : async () {
    if (playerName.isEmpty()) {
      Runtime.trap("Player name cannot be empty");
    };
    let newScore : HighScore = {
      playerName;
      score;
    };

    highScores.add(newScore);
    let sortedScores = highScores.toArray().sort();
    let limit = if (sortedScores.size() < 10) { sortedScores.size() } else { 10 };
    highScores := List.fromArray(sortedScores.sliceToArray(0, limit));
  };

  public query func getHighScores() : async [HighScore] {
    highScores.toArray();
  };
};
