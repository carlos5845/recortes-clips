from app.processors.reaction_analyzer import analyze_message_reactions


def test_detect_laughter() -> None:
    res1 = analyze_message_reactions("JAJAJAJA que bueno")
    assert res1.has_laugh is True
    assert res1.has_hype is False

    res2 = analyze_message_reactions("KEKW that was so funny")
    assert res2.has_laugh is True

    res3 = analyze_message_reactions("no way 😂😂😂")
    assert res3.has_laugh is True

    # Test with custom emote
    res4 = analyze_message_reactions("nice", emotes=[{"text": "LUL", "id": "425"}])
    assert res4.has_laugh is True
    assert res4.emote_count == 1


def test_detect_hype() -> None:
    res1 = analyze_message_reactions("POGGERS WHAT A PLAY")
    assert res1.has_hype is True
    assert res1.has_laugh is False

    res2 = analyze_message_reactions("VAMOOOOOOS 🔥🔥🔥")
    assert res2.has_hype is True

    res3 = analyze_message_reactions("insane clutch bro")
    assert res3.has_hype is True


def test_detect_clip_request() -> None:
    res1 = analyze_message_reactions("!clip")
    assert res1.has_clip_request is True

    res2 = analyze_message_reactions("clip that right now! 🎬")
    assert res2.has_clip_request is True


def test_detect_shock() -> None:
    res1 = analyze_message_reactions("WTF QUE ACABA DE PASAR?!")
    assert res1.has_shock is True
    assert res1.intensity > 0.4
    assert "wtf" in res1.keywords

    res2 = analyze_message_reactions("omg no puede ser 😱😱")
    assert res2.has_shock is True

    res3 = analyze_message_reactions("monkaS", emotes=[{"text": "monkaS", "id": "999"}])
    assert res3.has_shock is True


def test_intensity_and_keywords() -> None:
    res = analyze_message_reactions("JAJAJAJAJAJAJA QUE LOCOOOO!!!!!! 😂😂😂")
    assert res.has_laugh is True
    assert res.intensity >= 0.5
    assert res.laugh_weight >= 3
    assert "jaja" in res.keywords


def test_neutral_message() -> None:
    res = analyze_message_reactions("hello chat what game is this?")
    assert res.has_laugh is False
    assert res.has_hype is False
    assert res.has_clip_request is False
    assert res.emote_count == 0
