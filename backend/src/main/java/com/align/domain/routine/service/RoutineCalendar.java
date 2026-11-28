package com.align.domain.routine.service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutinePause;
import com.align.domain.routine.entity.RoutineRule;

record RoutineCalendar(Routine routine, List<RoutineRule> newestRulesFirst, List<RoutinePause> pauses) {

    RoutineRule ruleFor(LocalDate date) {
        return newestRulesFirst.stream().filter(rule -> !rule.getEffectiveFrom().isAfter(date)).findFirst().orElseThrow();
    }

    RoutinePause openPause() {
        return pauses.stream().filter(RoutinePause::isOpen).findFirst().orElse(null);
    }

    RoutinePause nextPause(LocalDate date) {
        return pauses.stream()
            .filter(pause -> pause.affectsDatesFrom(date))
            .min(Comparator.comparing(RoutinePause::getPausedFrom))
            .orElse(null);
    }

    RoutineRule occurrenceRule(LocalDate date) {
        if (!routine.includes(date) || pauses.stream().anyMatch(pause -> pause.includes(date))) {
            return null;
        }
        RoutineRule rule = ruleFor(date);
        return rule.repeatsOn(date) ? rule : null;
    }
}
