import unittest

from server.schemas import OrdersAllResponse


class TestOrdersSchema(unittest.TestCase):
    def test_orders_response_accepts_int_venue_id(self) -> None:
        payload = {
            "orders": [
                {
                    "order_id": 1,
                    "venue_id": 10,
                }
            ],
            "pagination": {
                "page": 1,
                "page_size": 50,
                "total_pages": 1,
                "total_items": 1,
                "has_next": False,
            },
        }
        OrdersAllResponse.model_validate(payload, strict=True)

