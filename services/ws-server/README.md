# WebSocket stock-alert service

TODO: Member 4 - Implement and run a standalone WebSocket server that broadcasts authenticated low-stock alerts.

The service must validate client access, avoid exposing user or supplier credentials, and publish alerts only after the inventory transaction commits. The event payload should contain only the product identifier, SKU, available quantity, minimum quantity, and event timestamp.

Suggested event name: `inventory.low_stock`.
