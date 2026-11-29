from backend.core.fields import contains_pattern, starts_with_pattern


def test_contains_pattern_trims_and_matches_anywhere() -> None:
    assert contains_pattern("  north ") == "%north%"


def test_like_wildcards_and_the_escape_character_match_themselves() -> None:
    assert contains_pattern("50%") == "%50\\%%"
    assert contains_pattern("a_b") == "%a\\_b%"
    assert contains_pattern("back\\slash") == "%back\\\\slash%"


def test_starts_with_pattern_is_escaped_the_same_way() -> None:
    assert starts_with_pattern(" 5_% ") == "5\\_\\%%"
