package com.align.domain.routine.dto;

import java.time.LocalDate;
import java.util.List;

import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutinePause;
import com.align.domain.routine.entity.RoutineRule;
import com.align.domain.routine.entity.RoutineRule.TimeOnPlanDate;
import com.align.domain.routine.entity.RoutineRule.Weekday;
import com.align.domain.tag.dto.TagResponse;

public record RoutineResponse(String id, LocalDate startsOn, LocalDate endsBefore, long version, Status status,
                              LocalDate pausedFrom, LocalDate resumedOn, Rule rule) {

    public static RoutineResponse from(Routine routine, RoutineRule rule, RoutinePause pause, List<TagResponse> tags) {
        Status status = Status.ACTIVE;
        if (routine.getEndsBefore() != null) {
            status = Status.ENDED;
            pause = null;
        } else if (pause != null) {
            status = Status.PAUSED;
        }
        return new RoutineResponse(routine.getId().toString(), routine.getStartsOn(), routine.getEndsBefore(),
            routine.getVersion(), status, pause == null ? null : pause.getPausedFrom(),
            pause == null ? null : pause.getResumedOn(),
            new Rule(rule.getEffectiveFrom(), rule.getTitle(), rule.getWeekdays(), Time.from(rule.getStart()),
                Time.from(rule.getEnd()), rule.isAutoStart(), tags));
    }

    public enum Status {
        ACTIVE, PAUSED, ENDED
    }

    public record Rule(LocalDate effectiveFrom, String title, List<Weekday> weekdays, Time start, Time end,
                       boolean autoStart, List<TagResponse> tags) {
    }

    public record Time(String time, int dayOffset) {
        private static Time from(TimeOnPlanDate time) {
            return time == null ? null : new Time(time.time().toString(), time.dayOffset());
        }
    }
}
