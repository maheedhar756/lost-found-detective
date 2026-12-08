import { CheckCircle2, ImagePlus, Sparkles, UploadCloud, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { apiClient, ApiError } from '../api/client';
import type { ItemCreateResponse, ItemPublic, ReportType } from '../types';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (result: ItemCreateResponse) => void;
  onInspectMatch: (item: ItemPublic) => void;
}

interface FormErrors {
  title?: string;
  description?: string;
  locationName?: string;
  eventTime?: string;
  contactHandle?: string;
  image?: string;
  submit?: string;
}

const CATEGORIES = ['Bags', 'Electronics', 'IDs & Cards', 'Accessories', 'Keys', 'Other'];
const ZONES = ['Library', 'Student Union', 'Engineering', 'Science Quad', 'Athletics', 'Campus Core'];

function defaultLocalDatetime(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function ReportModal({ isOpen, onClose, onCreated, onInspectMatch }: ReportModalProps) {
  const [reportType, setReportType] = useState<ReportType>('LOST');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Bags');
  const [locationName, setLocationName] = useState('');
  const [locationZone, setLocationZone] = useState('Library');
  const [eventTime, setEventTime] = useState(defaultLocalDatetime);
  const [contactHandle, setContactHandle] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [createdResult, setCreatedResult] = useState<ItemCreateResponse | null>(null);

  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    firstInputRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const handleFileSelected = (file: File | null) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        image: 'Unsupported file type. Please choose a JPEG, PNG, or WEBP image.',
      }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        image: 'Image exceeds the 5 MB maximum upload size.',
      }));
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setErrors((prev) => ({ ...prev, image: undefined }));
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    handleFileSelected(dropped);
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (title.trim().length < 3) {
      next.title = 'Please enter an item title (at least 3 characters).';
    }
    if (description.trim().length < 5) {
      next.description = 'Please include distinguishing details (at least 5 characters).';
    }
    if (locationName.trim().length < 2) {
      next.locationName = 'Please enter the building or spot where it was lost or found.';
    }
    if (!eventTime) {
      next.eventTime = 'Please select the date and time.';
    }
    if (contactHandle.trim().length < 2) {
      next.contactHandle = 'Please provide a campus email or contact handle.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});
    try {
      const formData = new FormData();
      formData.append('report_type', reportType);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('category', category);
      formData.append('location_name', locationName.trim());
      formData.append('location_zone', locationZone);
      formData.append('event_time', new Date(eventTime).toISOString());
      formData.append('contact_handle', contactHandle.trim());
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const result = await apiClient.createItem(formData);
      setCreatedResult(result);
      onCreated(result);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Failed to submit report. Please try again.';
      setErrors({ submit: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setCreatedResult(null);
    setTitle('');
    setDescription('');
    setLocationName('');
    setContactHandle('');
    setImageFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="report-modal-title" className="text-xl font-bold text-slate-900">
              Submit Lost or Found Report
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              VisionAgent, MatcherAgent, and NotifierAgent run automatically upon submission.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {createdResult ? (
          <div aria-live="polite" className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-emerald-950">
                    Report Recorded: {createdResult.item.title}
                  </h3>
                  <p className="mt-1 text-sm text-emerald-900">
                    VisionAgent extracted {createdResult.item.vision_colors.join(', ')} traits (
                    {createdResult.item.vision_source} mode).{' '}
                    {createdResult.matches.length > 0
                      ? `MatcherAgent discovered ${createdResult.matches.length} potential match(es)!`
                      : 'No immediate opposite-type match crossed the 55% threshold yet.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              {createdResult.matches.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const item = createdResult.item;
                    resetAndClose();
                    onInspectMatch(item);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Inspect Match &amp; Verify Ownership</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <fieldset>
              <legend className="text-sm font-semibold text-slate-800">Report Type</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                {(['LOST', 'FOUND'] as const).map((typeOption) => (
                  <label
                    key={typeOption}
                    className={`flex cursor-pointer items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                      reportType === typeOption
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report_type"
                      value={typeOption}
                      checked={reportType === typeOption}
                      onChange={() => setReportType(typeOption)}
                      className="sr-only"
                    />
                    <span>{typeOption === 'LOST' ? 'I Lost an Item' : 'I Found an Item'}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="report-title" className="block text-sm font-semibold text-slate-800">
                Item Title
              </label>
              <input
                ref={firstInputRef}
                id="report-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'error-report-title' : undefined}
                placeholder="e.g., Navy Herschel Canvas Backpack"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {errors.title && (
                <p id="error-report-title" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="report-description"
                className="block text-sm font-semibold text-slate-800"
              >
                Description &amp; Private Distinguishing Cues
              </label>
              <textarea
                id="report-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? 'error-report-description' : undefined}
                placeholder="Include unique stickers, scratches, tags, or interior items used by VerifierAgent..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {errors.description && (
                <p id="error-report-description" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="report-category"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Category
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-zone"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Campus Zone
                </label>
                <select
                  id="report-zone"
                  value={locationZone}
                  onChange={(e) => setLocationZone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {ZONES.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="report-location"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Specific Location
                </label>
                <input
                  id="report-location"
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  aria-invalid={Boolean(errors.locationName)}
                  aria-describedby={errors.locationName ? 'error-report-location' : undefined}
                  placeholder="e.g., Main Library 2nd Floor"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                {errors.locationName && (
                  <p id="error-report-location" className="mt-1 text-xs font-medium text-rose-700">
                    {errors.locationName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="report-time"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Date &amp; Time {reportType === 'LOST' ? 'Lost' : 'Found'}
                </label>
                <input
                  id="report-time"
                  type="datetime-local"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  aria-invalid={Boolean(errors.eventTime)}
                  aria-describedby={errors.eventTime ? 'error-report-time' : undefined}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                {errors.eventTime && (
                  <p id="error-report-time" className="mt-1 text-xs font-medium text-rose-700">
                    {errors.eventTime}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="report-contact"
                className="block text-sm font-semibold text-slate-800"
              >
                Contact Email or Handle
              </label>
              <input
                id="report-contact"
                type="text"
                value={contactHandle}
                onChange={(e) => setContactHandle(e.target.value)}
                aria-invalid={Boolean(errors.contactHandle)}
                aria-describedby={errors.contactHandle ? 'error-report-contact' : undefined}
                placeholder="e.g., alex.student@campus.edu"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {errors.contactHandle && (
                <p id="error-report-contact" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.contactHandle}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="report-image"
                className="block text-sm font-semibold text-slate-800"
              >
                Item Photo (Optional, JPEG/PNG/WEBP up to 5 MB)
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`mt-1.5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-slate-300 bg-slate-50 hover:border-slate-400'
                }`}
              >
                {previewUrl ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={previewUrl}
                      alt="Uploaded item preview"
                      className="h-32 w-48 rounded-lg object-cover shadow-sm"
                    />
                    <span className="text-xs font-medium text-slate-700">{imageFile?.name}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-600">
                    <UploadCloud className="h-7 w-7 text-slate-500" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-800">
                      Drag and drop an image here, or choose a file
                    </span>
                  </div>
                )}

                <input
                  id="report-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-invalid={Boolean(errors.image)}
                  aria-describedby={errors.image ? 'error-report-image' : undefined}
                  onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                  className="mt-3 block w-full max-w-xs cursor-pointer text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-800"
                />
              </div>
              {errors.image && (
                <p id="error-report-image" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.image}
                </p>
              )}
            </div>

            {errors.submit && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800"
              >
                {errors.submit}
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{isSubmitting ? 'Analyzing & Matching...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
