package com.align.domain.share.dto;

import static com.align.common.web.PlannerHttpValues.dateTime;
import static com.align.common.web.PlannerHttpValues.text;

import java.util.List;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ScheduleShareCreateRequest(
    @NotNull(message = "제목 공개 여부를 선택하세요.") Boolean showTitles,
    @NotNull(message = "공개 기간을 선택하세요.") Integer expiresInDays,
    @NotNull(message = "시간표 미리보기가 필요합니다.")
    List<@NotNull(message = "미리보기 항목을 확인하세요.") @Valid PreviewItem> preview
) {
    public List<ScheduleShareItem> previewItems() {
        return preview.stream().map(PreviewItem::toItem).toList();
    }

    public record PreviewItem(JsonNode title, @NotBlank(message = "시작 시각이 필요합니다.") String startsAt,
                              String endsAt) {
        private ScheduleShareItem toItem() {
            String publicTitle = title == null || title.isNull() ? null : text(title, "공개 제목");
            return new ScheduleShareItem(publicTitle, dateTime(startsAt, "시작 시각"), dateTime(endsAt, "종료 시각"));
        }
    }
}
