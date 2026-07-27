# Nutrition Scoring

Nutrition values are estimates per serving. They are not medical claims.

Required fields:

- caloriesKcal
- proteinG
- carbohydratesG
- fatG
- saturatedFatG
- fiberG
- sodiumMg

Scores are deterministic product signals:

- `heartHealthyScore`: improves with lower saturated fat, adequate fiber and controlled sodium.
- `fattyLiverFriendlyScore`: improves with lean protein, vegetables, fiber and moderate energy density.
- `mealPrepScore`: improves when food stores and reheats well.
- `lunchFriendlyScore`: improves when components can be cooled, packed and reheated safely.
- `familyFriendlyScore`: improves when ingredients are common, mild and practical for four people.

Example explanation:

“Điểm hỗ trợ tim mạch cao nhờ ít chất béo bão hòa và có rau, nhưng cần kiểm soát lượng nước mắm.”
