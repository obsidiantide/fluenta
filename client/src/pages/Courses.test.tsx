// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Courses from './Courses';

const getCourses = vi.fn();
const createCourse = vi.fn();
let role = 'STUDENT';

vi.mock('../api/courses', () => ({
  getCourses: (...a: unknown[]) => getCourses(...a),
  createCourse: (...a: unknown[]) => createCourse(...a),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role } }) }));

const COURSES = [
  { id: 1, title: 'English for Beginners', description: 'Basics', level: 'BEGINNER' },
  { id: 2, title: 'Business English', description: 'Meetings and emails', level: 'ADVANCED' },
];

const renderPage = () => render(<MemoryRouter><Courses /></MemoryRouter>);

describe('Courses page', () => {
  beforeEach(() => {
    role = 'STUDENT';
    getCourses.mockResolvedValue(COURSES);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lists loaded courses', async () => {
    renderPage();
    expect(screen.getByText('Loading courses...')).toBeTruthy();
    expect(await screen.findByText('English for Beginners')).toBeTruthy();
    expect(screen.getByText('Business English')).toBeTruthy();
  });

  it('filters by search text', async () => {
    renderPage();
    await screen.findByText('English for Beginners');
    fireEvent.change(screen.getByPlaceholderText('Search courses...'), { target: { value: 'business' } });
    expect(screen.queryByText('English for Beginners')).toBeNull();
    expect(screen.getByText('Business English')).toBeTruthy();
  });

  it('filters by level and shows the empty state', async () => {
    renderPage();
    await screen.findByText('English for Beginners');
    fireEvent.click(screen.getByRole('button', { name: 'ADVANCED' }));
    expect(screen.queryByText('English for Beginners')).toBeNull();
    expect(screen.getByText('Business English')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'INTERMEDIATE' }));
    expect(screen.getByText(/No courses found/)).toBeTruthy();
  });

  it('shows the load error instead of the list', async () => {
    getCourses.mockRejectedValue(new Error('Failed to fetch courses'));
    renderPage();
    expect(await screen.findByText('Failed to fetch courses')).toBeTruthy();
  });

  it('hides the create button for students and shows it for teachers', async () => {
    renderPage();
    await screen.findByText('English for Beginners');
    expect(screen.queryByText('+ Create Course')).toBeNull();
    cleanup();
    role = 'TEACHER';
    renderPage();
    expect(await screen.findByText('+ Create Course')).toBeTruthy();
  });

  it('creates a course as a teacher and refetches the list', async () => {
    role = 'TEACHER';
    createCourse.mockResolvedValue({});
    renderPage();
    await screen.findByText('English for Beginners');
    fireEvent.click(screen.getByText('+ Create Course'));
    fireEvent.change(screen.getByPlaceholderText('e.g. English for Beginners'), { target: { value: 'IELTS' } });
    fireEvent.click(screen.getByText('✨ Create Course'));
    await waitFor(() => expect(createCourse).toHaveBeenCalledWith({ title: 'IELTS', description: '', level: 'BEGINNER' }));
    await waitFor(() => expect(getCourses).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Create New Course')).toBeNull();
  });

  it('keeps the modal open and shows the server error when creation fails', async () => {
    role = 'TEACHER';
    createCourse.mockRejectedValue(new Error('Title already taken'));
    renderPage();
    await screen.findByText('English for Beginners');
    fireEvent.click(screen.getByText('+ Create Course'));
    fireEvent.change(screen.getByPlaceholderText('e.g. English for Beginners'), { target: { value: 'IELTS' } });
    fireEvent.click(screen.getByText('✨ Create Course'));
    expect(await screen.findByText('Title already taken')).toBeTruthy();
    expect(screen.getByText('Create New Course')).toBeTruthy();
  });
});
