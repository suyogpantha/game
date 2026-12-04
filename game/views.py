import json
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect


def home(request):
    high_score = request.session.get("high_score", 0)
    return render(request, "game/index.html", {"high_score": high_score})


@require_POST
@csrf_protect
def save_score(request):
    try:
        data = json.loads(request.body or "{}")
        score = max(0, min(int(data.get("score", 0)), 10_000_000))
        coins = max(0, min(int(data.get("coins", 0)), 1_000_000))
    except (ValueError, TypeError, json.JSONDecodeError):
        return JsonResponse({"ok": False, "error": "Invalid score data."}, status=400)

    high_score = max(request.session.get("high_score", 0), score)
    request.session["high_score"] = high_score
    request.session.modified = True

    return JsonResponse({
        "ok": True,
        "high_score": high_score,
        "score": score,
        "coins": coins,
    })
