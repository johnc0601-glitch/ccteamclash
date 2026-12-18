# Registration QA (staging only)

This branch uses the isolated Level Up staging database. Never merge the QA environment configuration into production or open public registration from this branch.

Backend transaction checks passed: closed-window protection, anonymous gateway reservation, Venmo and in-person and opt-out, five children across three family requests, admin approval, returning-player matching and preserved historical attendance and annual measurements, manual donation and independent shirt/disc tracking. All test fixtures were rolled back.

Browser QA: submit fictional family records, check success reference and contribution display, verify the review queue. Disable registration and remove fictional fixtures afterward. Automated email is disabled; do not send a payment.
