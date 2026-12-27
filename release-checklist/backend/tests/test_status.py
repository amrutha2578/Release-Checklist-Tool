from app.checklist import STEPS, release_status

def test_status_is_planned_when_no_steps_are_complete():
    assert release_status([]) == "planned"

def test_status_is_ongoing_until_every_step_is_complete():
    ids = [step["id"] for step in STEPS]
    assert release_status(ids[:-1]) == "ongoing"
    assert release_status(ids) == "done"
