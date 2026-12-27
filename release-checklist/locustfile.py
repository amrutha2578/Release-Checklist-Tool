import os
import random
import uuid
from datetime import datetime, timedelta, timezone
from locust import HttpUser, task, between

GRAPHQL_PATH = "/graphql"

class ReleaseApiUser(HttpUser):
    wait_time = between(0.2, 1.0)

    def on_start(self):
        self.release_id = None
        self.step_ids = []
        query = "query { checklistSteps { id label } }"
        with self.client.post(GRAPHQL_PATH, json={"query": query}, name="GraphQL checklistSteps", catch_response=True) as response:
            try:
                payload = response.json()
                if response.status_code != 200 or payload.get("errors"):
                    response.failure(str(payload.get("errors", response.status_code)))
                else:
                    self.step_ids = [step["id"] for step in payload["data"]["checklistSteps"]]
            except Exception as exc:
                response.failure(str(exc))

    @task(5)
    def list_releases(self):
        self.client.post(GRAPHQL_PATH, json={"query": "query { releases { id name status completedSteps } }"}, name="GraphQL releases")

    @task(2)
    def create_release(self):
        mutation = "mutation($input: CreateReleaseInput!) { createRelease(input: $input) { id status } }"
        variables = {"input": {"name": f"Load test {uuid.uuid4().hex[:8]}", "date": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(), "additionalInfo": "Locust benchmark record"}}
        with self.client.post(GRAPHQL_PATH, json={"query": mutation, "variables": variables}, name="GraphQL createRelease", catch_response=True) as response:
            try:
                payload = response.json()
                if payload.get("errors"):
                    response.failure(str(payload["errors"]))
                else:
                    self.release_id = payload["data"]["createRelease"]["id"]
            except Exception as exc:
                response.failure(str(exc))

    @task(3)
    def update_step(self):
        if not self.release_id or not self.step_ids:
            return
        mutation = "mutation($id: ID!, $stepId: String!, $completed: Boolean!) { setStep(id: $id, stepId: $stepId, completed: $completed) { id status } }"
        variables = {"id": self.release_id, "stepId": random.choice(self.step_ids), "completed": True}
        self.client.post(GRAPHQL_PATH, json={"query": mutation, "variables": variables}, name="GraphQL setStep")
