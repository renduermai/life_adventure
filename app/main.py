"""Adventure Camp application entry point."""
import logging
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from app.core.config import ROOT, Settings, load_settings
from app.core.database import Database
from app.core.logging import configure_logging

logger = logging.getLogger("adventure_camp")
PAGES = {
    "artifact-spirit": {"title": "器灵", "subtitle": "了解营地里的工具，找回用得上的功能。", "symbol": "✺"},
    "camp": {"title": "营地门牌", "subtitle": "每一段冒险，都从这里出发。", "symbol": "⌂"},
    "journey": {"title": "冒险地图", "subtitle": "看清方向，再迈出下一步。", "symbol": "◇"},
    "settings": {"title": "营地设置", "subtitle": "让营地成为适合你的地方。", "symbol": "⚙"},
    "quests": {"title": "主线任务", "subtitle": "让目标一步步清晰。", "symbol": "✧"},
    "tasks": {"title": "副本任务", "subtitle": "把下一步变成可以行动的小事。", "symbol": "▧"},
    "focus": {"title": "专注沙漏", "subtitle": "为当下留一段专注的时间。", "symbol": "⌛"},
    "journal": {"title": "历练手记", "subtitle": "让真实的行动留下痕迹。", "symbol": "✎"},
    "growth": {"title": "成长与奖励", "subtitle": "让每一步积累被看见。", "symbol": "✦"},
    "data": {"title": "数据与恢复", "subtitle": "导出与找回你的冒险记录。", "symbol": "▣"},
    "library": {"title": "藏经阁", "subtitle": "链接书架", "symbol": "▤"},
    "shining-memories": {"title": "闪光的回忆", "subtitle": "记住重要的人、物与期待。", "symbol": "✩"},
    "distractions": {"title": "杂念", "subtitle": "思绪记录", "symbol": "✎"},
    "startup": {"title": "启动状态", "subtitle": "先定位此刻，再决定下一步。", "symbol": "◈"},
    "life-timeline": {"title": "人生时间轴", "subtitle": "每个人都在进行一场属于自己的奥德赛。", "symbol": "◉"},
    "life-os": {"title": "人生运行系统", "subtitle": "先看见此刻，再慢慢找到适合自己的节奏。", "symbol": "◌"},
    "spirit-stones": {"title": "灵石区", "subtitle": "AI 能力中心", "symbol": "◆"},
    "spirit-root": {"title": "灵根", "subtitle": "从真实记录里看见反复出现的能力和信号。", "symbol": "❋"},
    "account": {"title": "角色账号", "subtitle": "这里是你的冒险身份。", "symbol": "◉"},
}


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    configure_logging(settings.log_level)
    database = Database(settings)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        logger.info("application_started")
        yield
        database.dispose()
        logger.info("application_stopped")

    app = FastAPI(title=settings.app_name, lifespan=lifespan, docs_url=None, redoc_url=None)
    app.state.database = database
    app.state.settings = settings
    app.state.pages = PAGES
    from app.modules.quests.router import router as quest_router
    app.include_router(quest_router)
    from app.modules.tasks.router import router as task_router
    app.include_router(task_router)
    from app.modules.activity.router import router as focus_router
    app.include_router(focus_router)
    from app.modules.activity.journal_router import router as journal_router
    app.include_router(journal_router)
    from app.modules.growth.router import router as growth_router
    app.include_router(growth_router)
    from app.modules.data_tools.router import router as data_router
    app.include_router(data_router)
    from app.modules.ai_gateway.router import router as ai_router
    app.include_router(ai_router)
    from app.modules.manual_focus import router as manual_focus_router
    app.include_router(manual_focus_router)
    # Historical tables remain mapped for existing foreign keys; no legacy routes are mounted.
    from app.modules.startup_chat import models as _legacy_chat, breakdown_models as _legacy_plans  # noqa: F401
    from app.modules.task_recommendation import models as _legacy_recommendations  # noqa: F401
    from app.modules.startup_state.router import router as startup_router
    app.include_router(startup_router)
    from app.modules.startup_items.router import router as items_router
    app.include_router(items_router)
    from app.modules.distractions.router import router as distractions_router
    app.include_router(distractions_router)
    from app.modules.library.router import router as library_router
    app.include_router(library_router)
    from app.modules.shining_memories.router import router as memory_router
    app.include_router(memory_router)
    from app.modules.shining_memories.people.router import router as people_router, friends_router
    app.include_router(people_router)
    app.include_router(friends_router)
    from app.modules.shining_memories.people.friend_map import router as friend_map_router
    app.include_router(friend_map_router)
    from app.modules.life_timeline import router as timeline_router
    app.include_router(timeline_router)
    from app.modules.shining_memories.resonance import GROUPS as resonance_groups, router as resonance_router
    app.include_router(resonance_router)
    from app.modules.shining_memories.people.analysis_router import router as person_analysis_router
    app.include_router(person_analysis_router)
    from app.modules.shining_memories.items.router import router as memory_items_router
    app.include_router(memory_items_router)
    from app.modules.shining_memories.wishes.router import router as memory_wishes_router
    app.include_router(memory_wishes_router)
    from app.modules.startup_chat.session_router import router as chat_router
    app.include_router(chat_router)
    from app.modules.life_os import models as _life_os_models  # noqa: F401
    from app.modules.life_os.router import router as life_os_router
    app.include_router(life_os_router)
    from app.modules.life_os import problem_models as _problem_models  # noqa: F401
    from app.modules.life_os.problem_router import router as problem_router
    app.include_router(problem_router)
    from app.modules.life_os import later_models as _later_life_os_models  # noqa: F401
    from app.modules.life_os.later_router import router as later_life_os_router
    app.include_router(later_life_os_router)
    from app.modules.life_os import schedule_models, care, attractors  # noqa: F401
    from app.modules.artifact_spirit.router import router as artifact_spirit_router
    app.include_router(artifact_spirit_router)
    from app.modules.spirit_root.router import router as spirit_root_router
    app.include_router(spirit_root_router)
    app.mount("/static", StaticFiles(directory=ROOT / "app/static"), name="static")
    templates = Jinja2Templates(directory=ROOT / "app/templates")

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = uuid4().hex
        request.state.request_id = request_id
        try:
            response = await call_next(request)
        except Exception as error:
            logger.error("request_failed type=%s", type(error).__name__, extra={"request_id": request_id})
            response = JSONResponse({"error": "请求暂时无法完成", "request_id": request_id}, status_code=500)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        response.headers["Cache-Control"] = "no-store"
        logger.info("request_completed method=%s status=%s", request.method, response.status_code, extra={"request_id": request_id})
        return response

    @app.get("/health/live")
    def live():
        return {"status": "ok", "stage": "0"}

    @app.get("/health/ready")
    def ready():
        status = database.status()
        return JSONResponse({"status": status.state, "message": status.message}, status_code=200 if status.ready else 503)

    def render(request: Request, page: str):
        return templates.TemplateResponse(request=request, name="page.html", context={
            "pages": PAGES, "page": page, "current": PAGES[page],
            "app_name": settings.app_name, "timezone": settings.app_timezone,
            "database_configured": bool(settings.database_url),
        })

    @app.get("/", response_class=HTMLResponse)
    def camp(request: Request):
        if database.sessions is None:
            return render(request, "camp")
        from app.modules.identity.service import current_user
        from app.modules.dashboard.service import dashboard
        with database.transaction() as db:
            user = current_user(db, request.cookies.get("camp_session"))
            if not user:
                return render(request, "camp")
            data = dashboard(db, user)
            return templates.TemplateResponse(request=request, name="dashboard.html", context={
                "pages": PAGES, "page": "camp", "current": PAGES["camp"],
                "app_name": settings.app_name, "user": user, "data": data})

    @app.get("/artifact-spirit", response_class=HTMLResponse)
    def artifact_spirit(request: Request):
        from app.modules.artifact_spirit.catalog import BY_KEY, entries, href
        return templates.TemplateResponse(request=request, name="artifact_spirit.html", context={
            "pages": PAGES, "page": "artifact-spirit", "current": PAGES["artifact-spirit"],
            "app_name": settings.app_name, "features": entries(), "by_key": BY_KEY, "href": href,
        })

    @app.get("/spirit-root", response_class=HTMLResponse)
    def spirit_root(request: Request):
        return templates.TemplateResponse(request=request, name="spirit_root.html", context={
            "pages": PAGES, "page": "spirit-root", "current": PAGES["spirit-root"],
            "app_name": settings.app_name,
        })

    @app.get("/journey", response_class=HTMLResponse)
    def journey(request: Request):
        return render(request, "journey")

    @app.get("/library", response_class=HTMLResponse)
    def library_page(request: Request):
        return templates.TemplateResponse(request=request, name="library.html", context={
            "pages": PAGES, "page": "library", "current": PAGES["library"], "app_name": settings.app_name})

    @app.get('/life-timeline', response_class=HTMLResponse)
    def life_timeline_page(request: Request):
        return templates.TemplateResponse(request=request, name='life_timeline.html', context={
            'pages': PAGES, 'page': 'life-timeline', 'current': PAGES['life-timeline'],
            'app_name': settings.app_name})

    @app.get('/shining-memories', response_class=HTMLResponse)
    @app.get('/shining-memories/{section}', response_class=HTMLResponse)
    def shining_memories(request: Request, section: str = 'people', start: bool = False):
        from fastapi import HTTPException
        if section not in {'people', 'friends', 'resonance', 'items', 'wishes'}:
            raise HTTPException(404, '页面不存在')
        return templates.TemplateResponse(request=request, name='shining_memories/page.html', context={
            'pages': PAGES, 'page': 'shining-memories', 'current': PAGES['shining-memories'],
            'app_name': settings.app_name, 'section': section,
            'resonance_started': start, 'resonance_groups': resonance_groups})

    @app.get("/distractions", response_class=HTMLResponse)
    def distractions(request: Request):
        from app.modules.identity.service import current_user
        zone = settings.app_timezone
        if database.sessions is not None:
            try:
                with database.transaction() as db:
                    user = current_user(db, request.cookies.get('camp_session'))
                    if user:
                        zone = user.timezone
            except Exception:
                logger.warning('distractions_timezone_unavailable')
        return templates.TemplateResponse(request=request, name="distractions.html", context={
            "pages": PAGES, "page": "distractions", "current": PAGES["distractions"],
            "app_name": settings.app_name, "user_timezone": zone})

    @app.get("/startup", response_class=HTMLResponse)
    def startup(request: Request):
        return templates.TemplateResponse(request=request, name="startup.html", context={"pages": PAGES, "page": "startup", "current": PAGES["startup"], "app_name": settings.app_name})

    @app.get("/spirit-stones", response_class=HTMLResponse)
    def spirit_stones(request: Request):
        return templates.TemplateResponse(request=request, name="spirit_stones.html", context={"pages": PAGES, "page": "spirit-stones", "current": PAGES["spirit-stones"], "app_name": settings.app_name})

    @app.get("/settings", response_class=HTMLResponse)
    def settings_page(request: Request):
        return render(request, "settings")

    return app


app = create_app()
