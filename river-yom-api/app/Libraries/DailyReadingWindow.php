<?php

namespace App\Libraries;

use CodeIgniter\Model;
use DateTimeImmutable;
use DateTimeZone;

final class DailyReadingWindow
{
    private const LOOKBACK_DAYS = 2;
    private DateTimeImmutable $now;

    public function __construct(?DateTimeImmutable $now = null)
    {
        $timezone = new DateTimeZone('Asia/Bangkok');
        $this->now = $now ? $now->setTimezone($timezone) : new DateTimeImmutable('now', $timezone);
    }

    public function date(): string
    {
        return $this->now->format('Y-m-d');
    }

    public function morningReportTimes(): array
    {
        $times = [];
        for ($offset = 0; $offset <= self::LOOKBACK_DAYS; $offset++) {
            $morning = $this->now->setTime(7, 0)->modify("-{$offset} days");
            if ($morning <= $this->now) {
                $times[] = $morning->format('Y-m-d H:i:s');
            }
        }
        return $times;
    }

    public function latest(Model $model, string $stationCode, array $metrics, bool $preferMorning = false): ?array
    {
        $start = $this->now->modify('-' . self::LOOKBACK_DAYS . ' days')->setTime(0, 0);
        $latest = $this->latestObservation($model, $stationCode, $metrics, $start);

        if (!$preferMorning || !$latest) {
            return $latest;
        }

        // For Tele daily reports, prefer the reading closest to 07:00 on the selected day.
        $day = new DateTimeImmutable(substr($latest['datetime'], 0, 10), $this->now->getTimezone());
        $target = $day->setTime(7, 0)->getTimestamp();
        $nearMorning = $this->readings($model, $stationCode, $metrics)
            ->where('datetime >=', $day->setTime(6, 30)->format('Y-m-d H:i:s'))
            ->where('datetime <=', min($day->setTime(7, 30), $this->now)->format('Y-m-d H:i:s'))
            ->orderBy('datetime', 'ASC')
            ->findAll();

        $bestDistance = PHP_INT_MAX;
        foreach ($nearMorning as $row) {
            $reading = new DateTimeImmutable($row['datetime'], $this->now->getTimezone());
            $distance = abs($reading->getTimestamp() - $target);
            if ($distance < $bestDistance) {
                $latest = $row;
                $bestDistance = $distance;
            }
        }
        return $latest;
    }

    public function latestObservation(Model $model, string $stationCode, array $metrics, ?DateTimeImmutable $start = null): ?array
    {
        $query = $this->readings($model, $stationCode, $metrics)
            ->where('datetime <=', $this->now->format('Y-m-d H:i:s'));
        if ($start !== null) {
            $query->where('datetime >=', $start->format('Y-m-d H:i:s'));
        }
        return $query->orderBy('datetime', 'DESC')->first();
    }

    private function readings(Model $model, string $stationCode, array $metrics): Model
    {
        $model->where('sta_code', $stationCode)->groupStart();
        foreach ($metrics as $metric) {
            $model->orWhere($metric . ' IS NOT NULL', null, false);
        }
        return $model->groupEnd();
    }
}
