from graph import EdgeData


def calculate_awake_time(edge_type: str, duration: int) -> int:
    if edge_type == "nighttrain":
        sleep_time = min(8 * 60, duration - 30)
        return max(duration - sleep_time, 30)
    elif edge_type == "nightferry":
        sleep_time = min(8 * 60, duration - 30)
        return max(duration - sleep_time, 30)
    elif edge_type == "nightbus":
        sleep_time = min(4 * 60, duration - 30)
        return max(duration - sleep_time, 30)
    else:
        return duration


def get_wait_until_next_departure(time: int, edge: EdgeData) -> int:
    week_minutes = 10080
    minute_of_week = time % week_minutes
    min_wait = week_minutes
    for minute in edge.departure_times:
        wait = (
            (minute if minute >= minute_of_week else (minute + week_minutes))
            - minute_of_week
        ) % week_minutes
        if wait < min_wait:
            min_wait = wait
    return min_wait


HOTEL_COST = 35.0
OVERNIGHT_TIME = 3 * 60  # check at 3am


def calculate_hotel_costs_for_edge(
    start_time: int, end_time: int, edge_type: str
) -> float:
    start_day_time = start_time % 1440
    mins_until_overnight = (
        (1440 + OVERNIGHT_TIME - start_day_time)
        if start_day_time >= OVERNIGHT_TIME
        else OVERNIGHT_TIME - start_day_time
    )

    costs: float = 0.0
    for _ in range(mins_until_overnight, end_time, 1440):
        if edge_type not in ["nightbus", "nighttrain", "nightferry"]:
            costs += HOTEL_COST

    return costs
