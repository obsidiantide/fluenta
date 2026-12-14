// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';

const getCourses = vi.fn();
const getEnrollments = vi.fn();
let user = { email: 'ann@example.com', role: 'STUDENT' };

vi.mock('../api/courses', () => ({
  getCourses: (...a: unknown[]) => getCourses(...a),
  getEnrollments: (...a: unknown[]) => getEnrollments(...a),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user }) }));

const course = (id: number) => ({
  id,
  title: `Course ${id}`,
  description: 'Description',
  level: 'BEGINNER',
});

const renderPage = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

describe('Dashboard page', () => {
  beforeEach(() => {
    user = { email: 'ann@example.com', role: 'STUDENT' };
    getCourses.mockResolvedValue([course(1), course(2), course(3), course(4)]);
    getEnrollments.mockResolvedValue([{ id: 1 }, { id: 2 }]);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows the student greeting, stats and only the first three courses', async () => {
    renderPage();
    expect(screen.getByText('Loading...')).toBeTruthy();
    expect(await screen.findByText('Course 1')).toBeTruthy();
    expect(screen.getByText(/Welcome back!/)).toBeTruthy();
    expect(screen.getByText('ann@example.com')).toBeTruthy();
    expect(screen.getByText('Enrolled')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Course 3')).toBeTruthy();
    expect(screen.queryByText('Course 4')).toBeNull();
  });

  it('uses teacher wording for teachers', async () => {
    user = { email: 't@example.com', role: 'TEACHER' };
    renderPage();
    expect(await screen.findByText('Course 1')).toBeTruthy();
    expect(screen.getByText(/Welcome, Teacher!/)).toBeTruthy();
    expect(screen.getByText('Active Students')).toBeTruthy();
  });

  it('offers course creation to teachers when there are no courses', async () => {
    user = { email: 't@example.com', role: 'TEACHER' };
    getCourses.mockResolvedValue([]);
    getEnrollments.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No courses available yet.')).toBeTruthy();
    expect(screen.getByText('Create a Course')).toBeTruthy();
  });

  it('does not offer course creation to students', async () => {
    getCourses.mockResolvedValue([]);
    getEnrollments.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No courses available yet.')).toBeTruthy();
    expect(screen.queryByText('Create a Course')).toBeNull();
  });

  it('shows the error and reloads on Retry', async () => {
    getCourses.mockRejectedValueOnce(new Error('Failed to fetch courses'));
    renderPage();
    expect(await screen.findByText(/Failed to fetch courses/)).toBeTruthy();

    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByText('Course 1')).toBeTruthy());
    expect(getCourses).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/Failed to fetch courses/)).toBeNull();
  });
});
