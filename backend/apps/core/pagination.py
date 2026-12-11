from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Lists come back as { count, next, previous, results }.

    ?page=2 moves through pages; ?page_size=100 asks for bigger pages (max 200).
    """

    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200
