// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CourseDetail from './CourseDetail';

const getCourseById = vi.fn();
const getLessonsByCourse = vi.fn();

vi.mock('../api/courses', () => ({
  getCourseById: (...a: unknown[]) => getCourseById(...a),
  getLessonsByCourse: (...a: unknown[]) => getLessonsByCourse(...a),
}));

const lesson = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Lesson ${id}`,
  content: `Content ${id}`,
  orderIndex: id,
  ...extra,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/courses/7']}>
      <Routes>
        <Route path="/courses/:id" element={<CourseDetail />} />
      </Routes>
    </MemoryRouter>,
  );

describe('CourseDetail page', () => {
  beforeEach(() => {
    getCourseById.mockResolvedValue({ id: 7, title: 'Spanish A1', description: 'Basics', level: 'BEGINNER' });
    getLessonsByCourse.mockResolvedValue([lesson(1), lesson(2, { materialsUrl: 'https://example.com/m.pdf' })]);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders the course header, lesson count and live session link', async () => {
    renderPage();
    expect(screen.getByText('Loading...')).toBeTruthy();
    expect(await screen.findByText('Spanish A1')).toBeTruthy();
    expect(screen.getByText('📚 2 Lessons')).toBeTruthy();
    expect(screen.getByText('2 total')).toBeTruthy();
    const join = screen.getByText(/Join Live Session/).closest('a');
    expect(join?.getAttribute('href')).toBe('/classroom/course-7');
    expect(getCourseById).toHaveBeenCalledWith(7);
    expect(getLessonsByCourse).toHaveBeenCalledWith(7);
  });

  it('expands a lesson on click and collapses it on a second click', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('Lesson 1'));
    expect(screen.getByText('Content 1')).toBeTruthy();
    expect(screen.queryByText('Content 2')).toBeNull();
    fireEvent.click(screen.getByText('Lesson 1'));
    expect(screen.queryByText('Content 1')).toBeNull();
  });

  it('shows the materials link only for lessons that have one', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('Lesson 1'));
    expect(screen.queryByText(/View Materials/)).toBeNull();
    fireEvent.click(screen.getByText('Lesson 2'));
    const link = screen.getByText(/View Materials/).closest('a');
    expect(link?.getAttribute('href')).toBe('https://example.com/m.pdf');
  });

  it('shows the empty state when the course has no lessons', async () => {
    getLessonsByCourse.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No lessons added yet for this course.')).toBeTruthy();
  });

  it('shows the error message when loading fails', async () => {
    getCourseById.mockRejectedValue(new Error('Boom'));
    renderPage();
    expect(await screen.findByText('Boom')).toBeTruthy();
  });
});
