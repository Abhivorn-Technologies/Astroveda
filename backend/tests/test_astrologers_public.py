import uuid

from app.modules.astrologers.schemas import UserAstrologerDetailOut, UserAstrologerListOut


def test_user_astrologer_list_out_hides_phone():
    out = UserAstrologerListOut(
        id=uuid.uuid4(),
        name="Acharya Raghav",
        photo_url=None,
        specialities=["Vedic", "Career"],
        languages=["en", "te"],
        experience_years=12,
        rate_per_minute=25.0,
        rating_avg=4.9,
        review_count=120,
        is_online=True,
        is_busy=False,
        is_enrolled_free_chat=True,
    )
    assert "phone" not in out.model_dump()


def test_user_astrologer_detail_out_includes_bio():
    out = UserAstrologerDetailOut(
        id=uuid.uuid4(),
        name="Acharya Raghav",
        photo_url=None,
        bio="15+ years in Vedic Astrology.",
        specialities=["Vedic"],
        languages=["en"],
        experience_years=15,
        rate_per_minute=25.0,
        rating_avg=5.0,
        review_count=0,
        is_online=True,
        is_busy=False,
        is_enrolled_free_chat=True,
    )
    assert out.bio == "15+ years in Vedic Astrology."


def test_follow_and_queue_schemas():
    from app.modules.astrologers.schemas import FollowStatusOut, JoinQueueRequest, QueueStatusOut

    f = FollowStatusOut(astrologer_id=uuid.uuid4(), following=True, follower_count=42)
    assert f.following is True
    assert f.follower_count == 42

    jq = JoinQueueRequest(mode="call")
    assert jq.mode == "call"

    qs = QueueStatusOut(
        astrologer_id=uuid.uuid4(),
        in_queue=True,
        mode="chat",
        position=2,
        estimated_wait_minutes=10,
    )
    assert qs.position == 2
