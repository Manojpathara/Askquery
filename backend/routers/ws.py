from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from websocket_manager import manager

router = APIRouter()

@router.websocket("/connect")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    await manager.send_log("WebSocket connection established", "info")
    try:
        while True:
            await websocket.receive_text()  # Keep alive
    except WebSocketDisconnect:
        manager.disconnect(websocket)