import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  formatFeeDisplay,
  formatShortDate,
  formatSlotLabel,
  jsonResponse,
  requireAuthenticatedUser,
} from "../_shared/common.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const supabase = createServiceClient();
    const auth = await requireAuthenticatedUser(req, supabase);
    if (!auth.ok) {
      return auth.response;
    }

    const userId = auth.user.id;
    const email = auth.user.email;

    if (email) {
      await supabase
        .from("consultation_bookings")
        .update({ user_id: userId })
        .is("user_id", null)
        .ilike("visitor_email", email.trim());
    }

    const { data: existingProfile } = await supabase
      .from("learner_profiles")
      .select("user_id, email, display_name, contact_phone, contact_note, created_at, updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    let profile = existingProfile;
    if (!profile) {
      const { data: inserted } = await supabase
        .from("learner_profiles")
        .upsert(
          {
            user_id: userId,
            email: email ?? "",
            display_name: "",
          },
          { onConflict: "user_id" }
        )
        .select("user_id, email, display_name, contact_phone, contact_note, created_at, updated_at")
        .single();
      profile = inserted;
    }

    const [
      { data: consultationSettings },
      { count: totalLessonsCount },
      { count: totalTopicsCount },
      { count: totalPublishedVideos },
      { data: lessonProgressRows },
      { data: topicProgressRows },
      { data: videoProgressRows },
      { data: bookingsRows },
      { data: certificateRow },
      { data: workbooksRows },
      { data: userNotificationRows },
    ] = await Promise.all([
      supabase
        .from("consultation_settings")
        .select("cancellation_cutoff_hours, max_reschedules_per_booking")
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("publish_status", "published"),
      supabase.from("course_topics").select("id", { count: "exact", head: true }),
      supabase
        .from("course_videos")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
      supabase
        .from("learner_lesson_progress")
        .select("lesson_id, status, last_topic_id, completed_at, last_activity_at")
        .eq("user_id", userId)
        .order("last_activity_at", { ascending: false }),
      supabase
        .from("learner_topic_progress")
        .select("lesson_id, topic_id, is_completed, completed_at")
        .eq("user_id", userId),
      supabase
        .from("learner_video_progress")
        .select("video_id, watched_seconds, completion_percent, is_completed, completed_at, last_watched_at")
        .eq("user_id", userId)
        .order("last_watched_at", { ascending: false }),
      supabase
        .from("consultation_bookings")
        .select(
          "id, reference_code, booking_date, slot_time, slot_start_utc, slot_end_utc, visitor_name, visitor_email, topic, challenge, goal, reference_url, fee_paise, currency, status, reschedule_count, last_rescheduled_at, cancellation_reason, cancelled_by, confirmed_at, cancelled_at, created_at"
        )
        .eq("user_id", userId)
        .order("slot_start_utc", { ascending: false })
        .limit(50),
      supabase
        .from("course_certificates")
        .select("id, certificate_code, recipient_name, course_slug, total_videos_completed, issued_at, revoked_at")
        .eq("user_id", userId)
        .eq("course_slug", "build-from-base-foundations")
        .is("revoked_at", null)
        .maybeSingle(),
      supabase
        .from("course_workbooks")
        .select("id, slug, title, availability_state, lesson_id, lesson:course_lessons(lesson_number, title, is_locked, publish_status)")
        .eq("is_active", true)
        .order("lesson_id", { ascending: true }),
      supabase
        .from("booking_notifications")
        .select("id, booking_id, notification_type, severity, title, message, metadata, is_read, read_at, created_at")
        .eq("recipient_role", "user")
        .eq("recipient_user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    const cutoffHours = consultationSettings?.cancellation_cutoff_hours ?? 24;
    const maxReschedules = consultationSettings?.max_reschedules_per_booking ?? 2;
    const cutoffMs = cutoffHours * 3600 * 1000;
    const nowMs = Date.now();

    const bookingIds = (bookingsRows ?? []).map((b) => b.id);
    const paymentMap = new Map<
      number,
      {
        provider: string;
        status: string;
        verified_at: string | null;
        refund_amount_paise: number | null;
        provider_refund_id: string | null;
        refund_initiated_at: string | null;
        refunded_at: string | null;
        refund_reason: string;
      }
    >();
    const eventsByBooking = new Map<
      number,
      Array<{
        id: number;
        eventType: string;
        actorType: string;
        note: string;
        createdAt: string;
      }>
    >();
    const reschedulesByBooking = new Map<
      number,
      Array<{
        id: number;
        bookingId: number;
        initiatedBy: string;
        fromBookingDate: string;
        fromSlotTime: string;
        fromSlotLabel: string;
        proposedBookingDate: string;
        proposedDateLabel: string;
        proposedSlotTime: string;
        proposedSlotLabel: string;
        proposedSlotStartUtc: string;
        reason: string;
        status: string;
        respondedBy: string | null;
        responseNote: string;
        respondedAt: string | null;
        createdAt: string;
      }>
    >();

    if (bookingIds.length > 0) {
      const [{ data: txRows }, { data: eventRows }, { data: reqRows }] = await Promise.all([
        supabase
          .from("payment_transactions")
          .select(
            "booking_id, provider, status, verified_at, refund_amount_paise, provider_refund_id, refund_initiated_at, refunded_at, refund_reason, created_at"
          )
          .in("booking_id", bookingIds)
          .order("created_at", { ascending: false }),
        supabase
          .from("booking_events")
          .select("id, booking_id, event_type, actor_type, note, created_at")
          .in("booking_id", bookingIds)
          .order("created_at", { ascending: false }),
        supabase
          .from("booking_reschedule_requests")
          .select(
            "id, booking_id, initiated_by, from_booking_date, from_slot_time, proposed_booking_date, proposed_slot_time, proposed_slot_start_utc, reason, status, responded_by, response_note, responded_at, created_at"
          )
          .in("booking_id", bookingIds)
          .order("created_at", { ascending: false }),
      ]);

      for (const tx of txRows ?? []) {
        if (!paymentMap.has(tx.booking_id)) {
          paymentMap.set(tx.booking_id, {
            provider: tx.provider,
            status: tx.status,
            verified_at: tx.verified_at,
            refund_amount_paise: tx.refund_amount_paise ?? null,
            provider_refund_id: tx.provider_refund_id ?? null,
            refund_initiated_at: tx.refund_initiated_at ?? null,
            refunded_at: tx.refunded_at ?? null,
            refund_reason: tx.refund_reason ?? "",
          });
        }
      }

      for (const ev of eventRows ?? []) {
        const list = eventsByBooking.get(ev.booking_id) ?? [];
        list.push({
          id: ev.id,
          eventType: ev.event_type,
          actorType: ev.actor_type,
          note: ev.note,
          createdAt: ev.created_at,
        });
        eventsByBooking.set(ev.booking_id, list);
      }

      for (const rr of reqRows ?? []) {
        const list = reschedulesByBooking.get(rr.booking_id) ?? [];
        list.push({
          id: rr.id,
          bookingId: rr.booking_id,
          initiatedBy: rr.initiated_by,
          fromBookingDate: rr.from_booking_date,
          fromSlotTime: rr.from_slot_time,
          fromSlotLabel: formatSlotLabel(rr.from_slot_time),
          proposedBookingDate: rr.proposed_booking_date,
          proposedDateLabel: formatShortDate(rr.proposed_booking_date),
          proposedSlotTime: rr.proposed_slot_time,
          proposedSlotLabel: formatSlotLabel(rr.proposed_slot_time),
          proposedSlotStartUtc: rr.proposed_slot_start_utc,
          reason: rr.reason ?? "",
          status: rr.status,
          respondedBy: rr.responded_by ?? null,
          responseNote: rr.response_note ?? "",
          respondedAt: rr.responded_at ?? null,
          createdAt: rr.created_at,
        });
        reschedulesByBooking.set(rr.booking_id, list);
      }
    }

    const bookings = (bookingsRows ?? []).map((row) => {
      const slotStartMs = new Date(row.slot_start_utc).getTime();
      const tx = paymentMap.get(row.id);
      const rrList = reschedulesByBooking.get(row.id) ?? [];
      const pendingReq = rrList.find((r) => r.status === "pending") ?? null;
      const hasPendingAdminProposal = pendingReq?.initiatedBy === "admin";
      const isUpcomingStatus =
        row.status === "confirmed" ||
        row.status === "rescheduled" ||
        row.status === "pending_payment";
      const withinModificationWindow = slotStartMs > nowMs + cutoffMs;

      const refundStatus =
        tx?.status === "refund_pending" || tx?.status === "refunded" ? tx.status : null;

      return {
        id: row.id,
        referenceCode: row.reference_code,
        bookingDate: row.booking_date,
        slotTime: row.slot_time,
        slotLabel: formatSlotLabel(row.slot_time),
        slotStartUtc: row.slot_start_utc,
        slotEndUtc: row.slot_end_utc,
        visitorName: row.visitor_name,
        visitorEmail: row.visitor_email,
        topic: row.topic,
        challenge: row.challenge,
        goal: row.goal,
        referenceUrl: row.reference_url,
        feeDisplay: formatFeeDisplay(row.fee_paise, row.currency),
        status: row.status,
        rescheduleCount: row.reschedule_count,
        lastRescheduledAt: row.last_rescheduled_at,
        cancellationReason: row.cancellation_reason,
        cancelledBy: row.cancelled_by,
        confirmedAt: row.confirmed_at,
        cancelledAt: row.cancelled_at,
        createdAt: row.created_at,
        paymentProvider: tx?.provider ?? "demo",
        paymentStatus: tx?.status ?? "created",
        refundInfo: refundStatus
          ? {
              status: refundStatus,
              provider: tx?.provider ?? "demo",
              amountDisplay: formatFeeDisplay(
                tx?.refund_amount_paise ?? row.fee_paise,
                row.currency
              ),
              providerRefundId: tx?.provider_refund_id ?? null,
              initiatedAt: tx?.refund_initiated_at ?? row.cancelled_at ?? null,
              refundedAt: tx?.refunded_at ?? null,
              reason: tx?.refund_reason || row.cancellation_reason || "",
            }
          : null,
        pendingRescheduleRequest: pendingReq,
        rescheduleHistory: rrList,
        canEditDetails: isUpcomingStatus,
        canReschedule:
          (row.status === "confirmed" || row.status === "rescheduled") &&
          (hasPendingAdminProposal ||
            (withinModificationWindow && row.reschedule_count < maxReschedules)),
        canCancel:
          row.status === "pending_payment" ||
          hasPendingAdminProposal ||
          ((row.status === "confirmed" || row.status === "rescheduled") && withinModificationWindow),
        events: eventsByBooking.get(row.id) ?? [],
      };
    });

    const publishedVideosTotal = totalPublishedVideos ?? 0;
    const lessonsTotal = totalLessonsCount ?? 17;
    const topicsTotal = totalTopicsCount ?? 245;

    const lessonProgressList = lessonProgressRows ?? [];
    const topicProgressList = topicProgressRows ?? [];
    const videoProgressList = videoProgressRows ?? [];

    const completedLessonsCount = lessonProgressList.filter(
      (row) => row.status === "completed"
    ).length;
    const completedTopicsCount = topicProgressList.filter((row) => row.is_completed).length;
    const completedVideosCount = videoProgressList.filter((row) => row.is_completed).length;

    const lastResumeLesson = lessonProgressList[0] ?? null;

    const overallPercent =
      publishedVideosTotal > 0
        ? Math.min(100, Math.round((completedVideosCount / publishedVideosTotal) * 100))
        : topicsTotal > 0 && completedTopicsCount > 0
          ? Math.min(100, Math.round((completedTopicsCount / topicsTotal) * 100))
          : lessonsTotal > 0
            ? Math.min(100, Math.round((completedLessonsCount / lessonsTotal) * 100))
            : 0;

    const workbooks = (workbooksRows ?? []).map((wb) => {
      const lesson = wb.lesson as unknown as {
        lesson_number?: number;
        title?: string;
        is_locked?: boolean;
        publish_status?: string;
      } | null;

      return {
        id: wb.id,
        slug: wb.slug,
        title: wb.title,
        availabilityState: wb.availability_state,
        lessonId: wb.lesson_id,
        lessonNumber: lesson?.lesson_number ?? null,
        lessonTitle: lesson?.title ?? null,
        isDownloadable:
          wb.availability_state === "published" &&
          lesson?.is_locked === false &&
          lesson?.publish_status === "published",
      };
    });

    const notifications = (userNotificationRows ?? []).map((n) => ({
      id: n.id,
      bookingId: n.booking_id,
      notificationType: n.notification_type,
      severity: n.severity,
      title: n.title,
      message: n.message,
      metadata: n.metadata ?? {},
      isRead: n.is_read,
      readAt: n.read_at,
      createdAt: n.created_at,
    }));

    return jsonResponse(req, 200, {
      profile: {
        userId,
        email: profile?.email || email || "",
        displayName: profile?.display_name ?? "",
        contactPhone: profile?.contact_phone ?? "",
        contactNote: profile?.contact_note ?? "",
      },
      bookingPolicy: {
        cancellationCutoffHours: cutoffHours,
        maxReschedulesPerBooking: maxReschedules,
      },
      notifications,
      unreadNotificationCount: notifications.filter((n) => !n.isRead).length,
      videoStats: {
        totalLessons: lessonsTotal,
        completedLessons: completedLessonsCount,
        totalTopics: topicsTotal,
        completedTopics: completedTopicsCount,
        totalPublishedVideos: publishedVideosTotal,
        completedVideos: completedVideosCount,
        completionPercent: overallPercent,
        plannedVideosTarget: topicsTotal,
        lastActiveLessonId: lastResumeLesson?.lesson_id ?? null,
        lastActiveTopicId: lastResumeLesson?.last_topic_id ?? null,
      },
      lessonProgress: lessonProgressList,
      topicProgress: topicProgressList,
      progress: videoProgressList,
      bookings,
      certificate: certificateRow ?? null,
      workbooks,
    });
  } catch (err) {
    console.error("learner-dashboard unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unexpected error loading account dashboard.",
    });
  }
});
